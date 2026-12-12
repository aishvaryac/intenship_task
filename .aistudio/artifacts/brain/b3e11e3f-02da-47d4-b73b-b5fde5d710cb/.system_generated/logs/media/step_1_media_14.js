const express = require('express');
const dotenv = require('dotenv');
const path = require('path');
const helmet = require('helmet');

dotenv.config({
    path: path.join(__dirname, '.env')
});

const app = express();

app.use(helmet());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// IMPORT ROUTES
const aiRoutes = require('./routes/aiRoutes');
const taskRoutes = require('./routes/taskRoutes');

// HOME
app.get('/', (req, res) => {
    res.json({
        success: true,
        message: 'PulseWorks AI Server Running'
    });
});

// TEST API
app.get('/api', (req, res) => {
    res.send('API Working Successfully');
});

// AI ROUTE
app.use('/ai', aiRoutes);

// TASK ROUTE
app.use('/tasks', taskRoutes);

// 404 HANDLER
app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: 'Route Not Found',
        requestedURL: req.originalUrl
    });
});

// SERVER START
const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
    console.log('PulseWorks Server Started');
    console.log(`Server running on port ${PORT}`);
    console.log(`AI API: http://localhost:${PORT}/ai/ask`);

    // DATABASE CONNECT
    const connectDB = require('./config/db');

    connectDB().catch(error => {
        console.error('MongoDB Error:', error.message);
    });
});