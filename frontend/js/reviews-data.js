// A backend can provide a matching array on window before this module loads.
const demoSlots = [
  {id:'iphone-17-short',productName:'iPhone 17 256GB',platform:'YouTube Shorts',creator:'KOL review',videoUrl:'',theme:'review-forest'},
  {id:'macbook-neo-tiktok',productName:'MacBook Neo',platform:'TikTok',creator:'KOL review',videoUrl:'',theme:'review-neon'},
  {id:'watch-series-12-reel',productName:'Apple Watch Series 12',platform:'Facebook Reels',creator:'KOL review',videoUrl:'',theme:'review-lilac'},
  {id:'xiaomi-15t-short',productName:'Xiaomi 15T 256GB',platform:'YouTube Shorts',creator:'KOL review',videoUrl:'',theme:'review-deepblue'},
  {id:'samsung-s26-tiktok',productName:'Samsung Galaxy S26 256GB',platform:'TikTok',creator:'KOL review',videoUrl:'',theme:'review-teal'},
  {id:'ipad-air-reel',productName:'Xiaomi Pad 8 128GB',platform:'Facebook Reels',creator:'KOL review',videoUrl:'',theme:'review-orange'}
];
export const reviewSlots = Array.isArray(window.TECHZONE_REVIEW_SLOTS) ? window.TECHZONE_REVIEW_SLOTS : demoSlots;
