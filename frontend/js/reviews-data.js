// A backend can provide a matching array on window before this module loads.
const demoSlots = [
  {id:'iphone-17-short',productName:'iPhone 17 256GB',platform:'YouTube Shorts',creator:'@thinkview',videoUrl:'https://www.youtube.com/shorts/5XbQcMneLAI',theme:'review-forest'},
  {id:'macbook-neo-short',productName:'MacBook Neo',platform:'YouTube Shorts',creator:'@huynl.schannel',videoUrl:'https://www.youtube.com/shorts/ZjdvbuslQt0',theme:'review-neon'},
  {id:'watch-series-12-short',productName:'Apple Watch Series 12',platform:'YouTube Shorts',creator:'@duyyy.real.channel',videoUrl:'https://www.youtube.com/shorts/UQuvHV2l3fU',theme:'review-lilac'},
  {id:'xiaomi-15t-short',productName:'Xiaomi 15T 256GB',platform:'YouTube Shorts',creator:'@vinhxo69',videoUrl:'https://www.youtube.com/shorts/O8AEyx4lDmY',theme:'review-deepblue'},
  {id:'samsung-s26-short',productName:'Samsung Galaxy S26 256GB',platform:'YouTube Shorts',creator:'@taixaitech',videoUrl:'https://www.youtube.com/shorts/lS7rgg1-76g',theme:'review-teal'},
  {id:'xiaomi-pad-8-short',productName:'Xiaomi Pad 8 128GB',platform:'YouTube Shorts',creator:'@realvatvostudio',videoUrl:'https://www.youtube.com/shorts/Pq6fH0Y52Qk',theme:'review-orange'}
];
export const reviewSlots = Array.isArray(window.TECHZONE_REVIEW_SLOTS) ? window.TECHZONE_REVIEW_SLOTS : demoSlots;
