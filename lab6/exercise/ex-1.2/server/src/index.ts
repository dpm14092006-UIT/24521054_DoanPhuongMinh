import 'dotenv/config';
import mongoose from 'mongoose';
import { createApp } from './app.js';

const app = createApp();
await mongoose.connect(process.env.MONGO_URI!); // không còn useNewUrlParser
app.listen(9000, () => console.log('API :9000'));
