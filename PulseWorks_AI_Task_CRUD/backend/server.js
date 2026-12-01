
const express = require('express');
const dotenv = require('dotenv');
const path = require('path');
const helmet = require('helmet');
const cors = require('cors');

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
const uploadRoutes = require('./routes/uploadRoutes');

// INITIALIZE EXPRESS
const app = express();

// SECURITY MIDDLEWARE
app.use(helmet());

// CORS CONFIGURATION
app.use(cors({
    origin: 'http://localhost:5173',
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
    credentials: true
}));

// BODY PARSING
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// TASK ROUTES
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
