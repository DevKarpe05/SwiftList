# 🚀 OLX Live Posting Setup Guide

This guide will help you set up real OLX posting for your FlipBot application.

## Current Status: Ready for Live Posting

✅ **Complete Infrastructure**
- Playwright browsers installed
- Direct OLX bot implemented
- Storage directory created
- Error handling and fallbacks in place

## 🔧 Setup Steps

### Step 1: System Dependencies (if needed)

In some environments, you may need additional system dependencies:

```bash
# If you encounter browser launch errors, try:
sudo apt-get update
sudo apt-get install -y \
  libglib2.0-0 \
  libnspr4 \
  libnss3 \
  libdbus-1-3 \
  libatk1.0-0 \
  libatk-bridge2.0-0 \
  libcups2 \
  libxcb1 \
  libxkbcommon0 \
  libatspi2.0-0 \
  libx11-6 \
  libxcomposite1 \
  libxdamage1 \
  libxext6 \
  libxfixes3 \
  libxrandr2 \
  libgbm1 \
  libcairo2 \
  libpango-1.0-0 \
  libasound2
```

### Step 2: Save OLX Login Cookies

Run this command to save your OLX login session:

```bash
tsx scripts/saveCookies.ts https://www.olx.in/ olx
```

**What happens:**
1. A browser window opens with OLX
2. Log in manually with your OLX account
3. Press Enter in the terminal to save cookies
4. Browser closes and cookies are saved to `storage/olx.json`

### Step 3: Test Live Posting

1. **Create a test listing** in FlipBot
2. **Upload an image** and generate content
3. **Submit the listing** - it will attempt real OLX posting
4. **Check dashboard** for status updates

## 🎯 How It Works

### Automatic Posting Flow
```
User creates listing
       ↓
AI generates content
       ↓
Direct OLX posting starts
       ↓
Status: pending → posted/failed
       ↓
Dashboard shows real-time updates
```

### Bot Behavior
- **With Cookies**: Posts directly to OLX using your account
- **Without Cookies**: Falls back to simulation mode
- **System Errors**: Gracefully handles missing dependencies

### Error Handling
- Login required → Clear error message
- Network issues → Automatic retry with exponential backoff
- Form changes → Robust selector fallbacks
- Browser crashes → Fallback to simulation

## 🔍 Troubleshooting

### "Login Required" Error
```
Solution: Run the cookie setup script again
Command: tsx scripts/saveCookies.ts https://www.olx.in/ olx
```

### Browser Launch Fails
```
Problem: Missing system dependencies
Solution: Install system packages (see Step 1)
```

### Posting Stuck at "Pending"
```
Check: Server logs for detailed error messages
Action: Try the retry button in dashboard
```

### OLX Changes Their UI
```
Update: Form selectors in server/bots/directOlxBot.ts
Tool: Use 'npx playwright codegen https://www.olx.in/post' to find new selectors
```

## ⚙️ Configuration Options

### Bot Settings (server/bots/directOlxBot.ts)
```typescript
// Change to headless: false for debugging
const browser = await chromium.launch({ 
  headless: true,  // ← Set to false to watch posting
  // ... other options
});
```

### Timeout Settings
```typescript
// Adjust timeouts based on your internet speed
await page.goto('https://www.olx.in/post', { timeout: 30000 }); // 30 seconds
await titleField.waitFor({ timeout: 10000 }); // 10 seconds
```

## 📊 Monitoring

### Success Indicators
- Dashboard status changes from "pending" to "posted"
- Real OLX URLs appear in listings
- Console shows "✓ Successfully posted to OLX"

### Failure Signs
- Status remains "pending" for >2 minutes
- Console shows "✗ Failed to post to OLX"
- Error messages in server logs

## 🔮 Next Steps

### Multiple Marketplace Support
- Quikr bot implementation
- Facebook Marketplace integration
- Simultaneous posting to all platforms

### Advanced Features
- Scheduled posting
- A/B testing different titles
- Automatic listing renewal
- Performance analytics

### Production Deployment
- Redis queue integration
- Monitoring dashboard
- Failed posting alerts
- Rate limiting and anti-detection

## 🆘 Need Help?

**Common Issues:**
1. Cookies expired → Re-run setup script
2. OLX form changed → Update selectors
3. Network timeout → Check internet connection
4. System dependencies → Install required packages

**Debug Mode:**
Set `headless: false` in directOlxBot.ts to watch the posting process live.

---

**Your FlipBot is now ready for live OLX posting! 🎉**