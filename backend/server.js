import { createServer } from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const port = Number(process.env.PORT || 3000);
const databasePath = fileURLToPath(new URL('./data/db.json', import.meta.url));
const localOrigin = /^https?:\/\/(localhost|127\.0\.0\.1):\d+$/;
let writeQueue = Promise.resolve();

async function readDb(){return JSON.parse(await readFile(databasePath,'utf8'))}
function persist(db){writeQueue=writeQueue.then(()=>writeFile(databasePath,`${JSON.stringify(db,null,2)}\n`,'utf8'));return writeQueue}
function send(res,status,payload){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(payload))}
async function readBody(req){let body='';for await(const chunk of req)body+=chunk;if(body.length>1_000_000)throw new Error('Request body is too large');return body?JSON.parse(body):{}}
function slug(value){return value.toLocaleLowerCase('vi').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')}

const server=createServer(async(req,res)=>{
  const origin=req.headers.origin;
  if(origin&&localOrigin.test(origin))res.setHeader('Access-Control-Allow-Origin',origin);
  res.setHeader('Vary','Origin');
  res.setHeader('Access-Control-Allow-Methods','GET,POST,PATCH,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers','Content-Type');
  if(req.method==='OPTIONS'){res.writeHead(204);res.end();return}
  const url=new URL(req.url||'/',`http://${req.headers.host||'localhost'}`);
  const path=url.pathname.replace(/\/$/,'');
  try{
    if(path==='/api/health')return send(res,200,{ok:true,service:'TechZone API'});
    if(path==='/api/admin/bootstrap'&&req.method==='GET')return send(res,200,await readDb());
    const db=await readDb();
    if(path==='/api/admin/summary'&&req.method==='GET')return send(res,200,db.summary);
    if(path==='/api/admin/products'&&req.method==='GET')return send(res,200,db.products);
    if(path==='/api/admin/orders'&&req.method==='GET')return send(res,200,db.orders);
    if(path==='/api/admin/customers'&&req.method==='GET')return send(res,200,db.customers);
    if(path==='/api/admin/categories'&&req.method==='GET')return send(res,200,db.categories);
    if(path==='/api/admin/promotions'&&req.method==='GET')return send(res,200,db.promotions);
    if(path==='/api/admin/settings'&&req.method==='GET')return send(res,200,db.settings);

    if(path==='/api/admin/products'&&req.method==='POST'){
      const input=await readBody(req);
      if(!input.name||!input.category||!Number.isFinite(Number(input.price))||Number(input.price)<=0)return send(res,400,{error:'Tên, danh mục và giá sản phẩm là bắt buộc.'});
      const product={id:slug(input.name),name:String(input.name).trim(),type:String(input.category),category:String(input.category),categories:[String(input.category)],desc:'Sản phẩm chính hãng · Bảo hành theo nhà sản xuất',price:Number(input.price),old:Number(input.price),off:'',emoji:String(input.emoji||'📦'),color:'#eaf5fb',badge:'Mới',stock:Math.max(0,Number(input.stock)||0)};
      if(db.products.some(item=>item.id===product.id))return send(res,409,{error:'Sản phẩm đã tồn tại.'});
      db.products.unshift(product);await persist(db);return send(res,201,product);
    }
    const productStock=path.match(/^\/api\/admin\/products\/([^/]+)\/stock$/);
    if(productStock&&req.method==='PATCH'){
      const product=db.products.find(item=>item.id===decodeURIComponent(productStock[1]));if(!product)return send(res,404,{error:'Không tìm thấy sản phẩm.'});
      const input=await readBody(req);if(!Number.isFinite(Number(input.stock))||Number(input.stock)<0)return send(res,400,{error:'Tồn kho không hợp lệ.'});
      product.stock=Number(input.stock);await persist(db);return send(res,200,product);
    }
    const orderStatus=path.match(/^\/api\/admin\/orders\/([^/]+)$/);
    if(orderStatus&&req.method==='PATCH'){
      const order=db.orders.find(item=>item.id===decodeURIComponent(orderStatus[1]));if(!order)return send(res,404,{error:'Không tìm thấy đơn hàng.'});
      const input=await readBody(req);const statuses=['Chờ xác nhận','Đang xử lý','Đang giao','Đã hoàn tất','Đã hủy'];if(!statuses.includes(input.status))return send(res,400,{error:'Trạng thái đơn hàng không hợp lệ.'});
      order.status=input.status;await persist(db);return send(res,200,order);
    }
    if(path==='/api/admin/settings'&&req.method==='PATCH'){
      const input=await readBody(req);db.settings={...db.settings,...input};await persist(db);return send(res,200,db.settings);
    }
    return send(res,404,{error:'Không tìm thấy API.'});
  }catch(error){
    const status=error instanceof SyntaxError?400:500;
    return send(res,status,{error:status===400?'Dữ liệu JSON không hợp lệ.':'Lỗi máy chủ.',detail:process.env.NODE_ENV==='development'?error.message:undefined});
  }
});

server.listen(port,'0.0.0.0',()=>console.log(`TechZone API running at http://127.0.0.1:${port}`));
