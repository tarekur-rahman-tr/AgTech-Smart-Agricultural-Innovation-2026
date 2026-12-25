
import { v2 as cloudinary } from 'cloudinary';

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET
});

// Tests can put a fake on globalThis.__TEST_CLOUDINARY__ so no real upload happens
export default globalThis.__TEST_CLOUDINARY__ || cloudinary;
