require('dotenv').config();
const express = require('express');
const mysql = require('mysql2/promise');
const cors = require('cors');

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Database connection pool
const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  port: process.env.DB_PORT || 3306,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

// Initialize database schema securely on start
async function initDB() {
  try {
    await pool.query('ALTER TABLE users ADD COLUMN password VARCHAR(255)');
  } catch (err) {} // Ignore if already exists
  try {
    await pool.query('ALTER TABLE users ADD COLUMN role VARCHAR(50) DEFAULT "user"');
  } catch (err) {} // Ignore if already exists
}
initDB();

// Root endpoint so browser doesn't show "Cannot GET /"
app.get('/', (req, res) => {
  res.send('Backend Server is Running!');
});

// Get all users
app.get('/api/users', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT id, name, email, role FROM users');
    res.json(rows);
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Register new user
app.post('/api/register', async (req, res) => {
  const { name, email, password, role } = req.body;
  if (!name || !email || !password) {
    return res.status(400).json({ success: false, message: 'Name, email and password are required' });
  }
  
  try {
    const [result] = await pool.query(
      'INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)',
      [name, email, password, role || 'user']
    );
    res.json({ success: true, message: 'User registered successfully', id: result.insertId });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ success: false, message: 'Database failure: ' + error.message });
  }
});

// Login user
app.post('/api/login', async (req, res) => {
  const { name, password } = req.body;
  if (!name || !password) {
    return res.status(400).json({ success: false, message: 'Name and password are required' });
  }

  try {
    const [rows] = await pool.query('SELECT * FROM users WHERE name = ? AND password = ?', [name, password]);
    if (rows.length > 0) {
      res.json({ success: true, message: 'Login successful', user: rows[0] });
    } else {
      res.status(401).json({ success: false, message: 'Invalid username or password!' });
    }
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ success: false, message: 'Database failure: ' + error.message });
  }
});

// Test connection endpoint
app.get('/api/test-db', async (req, res) => {
  try {
    const connection = await pool.getConnection();
    connection.release(); // release the connection back to the pool
    res.json({
      success: true,
      message: 'Successfully connected to the MySQL database!',
      database: process.env.DB_NAME
    });
  } catch (error) {
    console.error('Database connection failed:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to connect to the database. Please check your credentials and ensure MySQL is running.',
      error: error.message
    });
  }
});

// A sample query endpoint
app.get('/api/time', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT NOW() as currentTime');
    res.json({ success: true, currentTime: rows[0].currentTime });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Backend server is running on http://localhost:${PORT}`);
});
