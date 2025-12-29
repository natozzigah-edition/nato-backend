const express = require('express');
const axios = require('axios');
const cors = require('cors');
const moment = require('moment');

const app = express();
app.use(express.json());
app.use(cors());

const port = process.env.PORT || 3000;

// SAFARICOM CREDENTIALS (Loaded from Environment Variables)
const CONSUMER_KEY = process.env.CONSUMER_KEY;
const CONSUMER_SECRET = process.env.CONSUMER_SECRET;
const SHORTCODE = process.env.SHORTCODE; // Sandbox: 174379
const PASSKEY = process.env.PASSKEY; // Sandbox Passkey

// 1. GENERATE TOKEN MIDDLEWARE
const generateToken = async (req, res, next) => {
    const auth = Buffer.from(`${CONSUMER_KEY}:${CONSUMER_SECRET}`).toString('base64');
    try {
        const response = await axios.get(
            'https://sandbox.safaricom.co.ke/oauth/v1/generate?grant_type=client_credentials',
            { headers: { Authorization: `Basic ${auth}` } }
        );
        req.token = response.data.access_token;
        next();
    } catch (error) {
        console.error("Token Error:", error.response ? error.response.data : error.message);
        res.status(500).json({ error: 'Failed to generate token' });
    }
};

// 2. STK PUSH ROUTE
app.post('/stk-push', generateToken, async (req, res) => {
    const { phoneNumber, amount } = req.body;
    
    // Format phone: 07XX -> 2547XX
    const formattedPhone = phoneNumber.startsWith('0') ? '254' + phoneNumber.substring(1) : phoneNumber;
    const timestamp = moment().format('YYYYMMDDHHmmss');
    const password = Buffer.from(SHORTCODE + PASSKEY + timestamp).toString('base64');

    try {
        const response = await axios.post(
            'https://sandbox.safaricom.co.ke/mpesa/stkpush/v1/processrequest',
            {
                BusinessShortCode: SHORTCODE,
                Password: password,
                Timestamp: timestamp,
                TransactionType: "CustomerPayBillOnline",
                Amount: Math.ceil(amount),
                PartyA: formattedPhone,
                PartyB: SHORTCODE,
                PhoneNumber: formattedPhone,
                CallBackURL: "https://mydomain.com/callback", // Dummy URL for now
                AccountReference: "NatoEdition",
                TransactionDesc: "Payment"
            },
            { headers: { Authorization: `Bearer ${req.token}` } }
        );
        res.json(response.data);
    } catch (error) {
        console.error("STK Error:", error.response ? error.response.data : error.message);
        res.status(500).json({ error: 'STK Push Failed' });
    }
});

// 3. ROOT ROUTE (To check if server is running)
app.get('/', (req, res) => {
    res.send('Natozzigah Server is Running!');
});

app.listen(port, () => {
    console.log(`Server running on port ${port}`);
});

