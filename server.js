require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const path = require('path');
const { customAlphabet } = require('nanoid');
const Url = require('./models/Url');

const app = express();

// ── Middleware ────────────────────────────────────────────
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ── Nanoid setup (base-62, 7 chars) ─────────────────────
const alphabet = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
const nanoid = customAlphabet(alphabet, 7);

// ── MongoDB connection ───────────────────────────────────
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/urlshortener';
const PORT = parseInt(process.env.PORT, 10) || 3000;

mongoose.connect(MONGODB_URI)
	.then(() => console.log('✅ MongoDB connected'))
	.catch(err => console.error('❌ MongoDB connection error:', err));

// ── Helper ───────────────────────────────────────────────
function normalizeUrl(input) {
	if (!input) return null;
	try {
		const withProto = input.match(/^https?:\/\//i) ? input : `http://${input}`;
		const urlObj = new URL(withProto);
		return urlObj.href;
	} catch (err) {
		return null;
	}
}

// ── API: Shorten a URL ──────────────────────────────────
app.post('/api/shorten', async (req, res) => {
	try {
		const { url } = req.body;
		const normalized = normalizeUrl(url);
		if (!normalized) return res.status(400).json({ error: 'Invalid URL' });

		// Check if URL already shortened
		let existing = await Url.findOne({ originalUrl: normalized });
		if (existing) {
			return res.json({
				shortUrl: `${req.protocol}://${req.get('host')}/${existing.shortCode}`,
				shortCode: existing.shortCode,
				originalUrl: existing.originalUrl,
				clicks: existing.clicks || 0,
				createdAt: existing.createdAt
			});
		}

		// Generate unique short code
		let code;
		let collision = true;
		while (collision) {
			code = nanoid();
			const found = await Url.findOne({ shortCode: code });
			if (!found) collision = false;
		}

		const doc = new Url({ originalUrl: normalized, shortCode: code });
		await doc.save();

		res.json({
			shortUrl: `${req.protocol}://${req.get('host')}/${code}`,
			shortCode: code,
			originalUrl: normalized,
			clicks: 0,
			createdAt: doc.createdAt
		});
	} catch (err) {
		console.error(err);
		res.status(500).json({ error: 'Server error' });
	}
});

// ── API: Get all shortened URLs ─────────────────────────
app.get('/api/urls', async (req, res) => {
	try {
		const urls = await Url.find().sort({ createdAt: -1 }).limit(50);
		const host = `${req.protocol}://${req.get('host')}`;
		const result = urls.map(u => ({
			shortUrl: `${host}/${u.shortCode}`,
			shortCode: u.shortCode,
			originalUrl: u.originalUrl,
			clicks: u.clicks || 0,
			createdAt: u.createdAt
		}));
		res.json(result);
	} catch (err) {
		console.error(err);
		res.status(500).json({ error: 'Server error' });
	}
});

// ── API: Stats for a code ───────────────────────────────
app.get('/api/stats/:code', async (req, res) => {
	try {
		const { code } = req.params;
		const doc = await Url.findOne({ shortCode: code });
		if (!doc) return res.status(404).json({ error: 'Not found' });
		res.json({
			shortCode: doc.shortCode,
			originalUrl: doc.originalUrl,
			clicks: doc.clicks || 0,
			createdAt: doc.createdAt
		});
	} catch (err) {
		console.error(err);
		res.status(500).json({ error: 'Server error' });
	}
});

// ── API: Delete a shortened URL ─────────────────────────
app.delete('/api/urls/:code', async (req, res) => {
	try {
		const { code } = req.params;
		const doc = await Url.findOneAndDelete({ shortCode: code });
		if (!doc) return res.status(404).json({ error: 'Not found' });
		res.json({ message: 'Deleted successfully' });
	} catch (err) {
		console.error(err);
		res.status(500).json({ error: 'Server error' });
	}
});

// ── Redirect: Short code → Original URL ─────────────────
app.get('/:code', async (req, res) => {
	try {
		const { code } = req.params;
		// Skip favicon and known static paths
		if (code === 'favicon.ico') return res.status(204).end();

		const doc = await Url.findOne({ shortCode: code });
		if (!doc) return res.status(404).send('Not found');
		doc.clicks = (doc.clicks || 0) + 1;
		await doc.save();
		res.redirect(doc.originalUrl);
	} catch (err) {
		console.error(err);
		res.status(500).send('Server error');
	}
});

// ── Start server ─────────────────────────────────────────
app.listen(PORT, () => {
	console.log(`🚀 Server listening on http://localhost:${PORT}`);
});
