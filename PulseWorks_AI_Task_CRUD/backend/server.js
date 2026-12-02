
const express = require('express');
const dotenv = require('dotenv');
const path = require('path');
const helmet = require('helmet');
const cors = require('cors');
const cookieParser = require('cookie-parser');

// LOAD ENVIRONMENT VARIABLES
const envResult = dotenv.config({
    path: path.join(__dirname, '.env')
});

console.log('ENV FILE:', envResult.error ? 'NOT LOADED' : 'LOADED');
console.log('MONGO_URL EXISTS:', Boolean(process.env.MONGO_URL));

// IMPORT DATABASE
const connectDB = require('./config/db');
const { configureCloudinary, isCloudinaryConfigured } = require('./config/cloudinary');
configureCloudinary();
console.log('CLOUDINARY CONFIGURED:', isCloudinaryConfigured());

// IMPORT MIDDLEWARE
const errorHandler = require('./middleware/errorMiddleware');

// IMPORT ROUTES
const taskRoutes = require('./routes/taskRoutes');
const authRoutes = require('./routes/authRoutes');
const uploadRoutes = require('./routes/uploadRoutes');

// INITIALIZE EXPRESS
const app = express();

// SECURITY MIDDLEWARE
app.use(helmet());

// CORS CONFIGURATION
app.use(cors({
    origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true
}));

// BODY PARSING
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// AUTH AND TASK ROUTES
app.use('/auth', authRoutes);
app.use('/tasks', taskRoutes);

// UPLOAD ROUTE
app.use('/upload', uploadRoutes);

// HOME ROUTE
app.get('/', (req, res) => {
    res.status(200).json({
        success: true,
        message: 'PulseWorks AI Server Running Successfully!'
    });
});

// API TEST
app.get('/api', (req, res) => {
    res.status(200).send('GET API Working Successfully!');
});

// ERROR HANDLER
app.use(errorHandler);

// START SERVER
const startServer = async () => {
    try {
        await connectDB();
        await require('./utils/seedAdmin')();

        const PORT = process.env.PORT || 3000;

        app.listen(PORT, () => {
            console.log('PulseWorks AI Backend Started');
            console.log(`Server running on port ${PORT}`);
        });

    } catch (error) {
        console.error('Server startup failed:', error.message);
        process.exit(1);
    }
};

startServer();
