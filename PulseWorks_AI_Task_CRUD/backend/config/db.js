const mongoose = require('mongoose');

const connectDB = async () => {
    try {
        if (!process.env.MONGO_URL) {
            throw new Error('MONGO_URL is missing in .env');
        }

        await mongoose.connect(process.env.MONGO_URL);

        console.log('MongoDB Atlas Connected Successfully!');
    } catch (error) {
        console.log('MongoDB Connection Failed:', error.message);
        throw error;
    }
};

module.exports = connectDB;