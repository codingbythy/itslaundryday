# WhatsApp Laundry Booking Bot

An automated WhatsApp bot for managing laundry room bookings in apartment buildings. Built with whatsapp-web.js and node-cron.

## Features

- **10 Apartments Support**: Manage bookings for apartments 1-10
- **3 Daily Time Slots**:
  - Morning: 7AM - 12PM
  - Afternoon: 12PM - 5PM
  - Evening: 5PM - 10PM
- **Real-time Availability Checking**: See which apartments and slots are available
- **Easy Booking System**: Book slots via simple WhatsApp commands
- **Booking Management**: View and cancel your bookings
- **Automated Reminders**: Get WhatsApp notifications 1 hour before your slot
- **JSON Database**: Simple file-based storage (no external database required)

## Prerequisites

- Node.js (v14 or higher)
- npm or yarn
- A WhatsApp account

## Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd itslaundryday
```

2. Install dependencies:
```bash
npm install
```

3. Start the bot:
```bash
npm start
```

4. Scan the QR code with your WhatsApp:
   - Open WhatsApp on your phone
   - Go to Settings → Linked Devices
   - Tap "Link a Device"
   - Scan the QR code displayed in the terminal

## Usage

Once the bot is running and connected, you can send commands via WhatsApp messages.

### Available Commands

#### 📅 Check Availability
```
!availability <date>
```
Check which apartments and slots are available for a specific date.

**Example:**
```
!availability 2026-01-25
```

#### 🔖 Book a Slot
```
!book <apartment> <date> <slot>
```
Book a laundry slot.

**Parameters:**
- `apartment`: Number from 1 to 10
- `date`: Date in YYYY-MM-DD format
- `slot`: `morning`, `afternoon`, or `evening`

**Example:**
```
!book 5 2026-01-25 morning
```

#### 📋 View Your Bookings
```
!mybookings
```
See all your current bookings with their IDs.

**Example:**
```
!mybookings
```

#### ❌ Cancel a Booking
```
!cancel <booking-id>
```
Cancel a booking using its ID (get the ID from `!mybookings`).

**Example:**
```
!cancel 1234567890
```

#### ❓ Help
```
!help
```
Display all available commands.

## How It Works

### Booking System
- Each apartment can have one booking per time slot per day
- Bookings are stored in `bookings.json`
- Users can only cancel their own bookings
- Past dates cannot be booked

### Notification System
- The bot checks every minute for upcoming bookings
- Sends a reminder 1 hour before the slot starts
- Reminders include apartment number, date, and time slot

### Data Structure
Bookings are stored in JSON format:
```json
{
  "bookings": [
    {
      "id": "1234567890",
      "phone": "1234567890@c.us",
      "apartment": 5,
      "date": "2026-01-25",
      "slot": "morning",
      "createdAt": "2026-01-20T10:30:00.000Z"
    }
  ]
}
```

## File Structure

```
itslaundryday/
├── bot.js              # Main bot application
├── bookings.json       # Database file (auto-created)
├── package.json        # Node.js dependencies
├── .gitignore         # Git ignore rules
└── README.md          # Documentation
```

## Development

### Run with Auto-reload
```bash
npm run dev
```

### Configuration

To modify apartments or time slots, edit the configuration in `bot.js`:

```javascript
const APARTMENTS = Array.from({ length: 10 }, (_, i) => i + 1); // 1-10

const TIME_SLOTS = {
    morning: { label: 'Morning (7AM-12PM)', start: 7, end: 12 },
    afternoon: { label: 'Afternoon (12PM-5PM)', start: 12, end: 17 },
    evening: { label: 'Evening (5PM-10PM)', start: 17, end: 22 }
};
```

## Troubleshooting

### QR Code Won't Scan
- Make sure your terminal supports QR code display
- Try refreshing the terminal or restarting the bot
- Ensure your phone has a stable internet connection

### Bot Not Responding
- Check if the bot is still running
- Verify you're sending commands in a direct message (not a group)
- Make sure commands start with `!`

### Authentication Issues
- Delete the `.wwebjs_auth` folder and restart
- Make sure you're using the latest version of WhatsApp

### Reminders Not Working
- Verify the system time is correct
- Check the bot logs for any errors
- Ensure bookings are in the future

## Security Notes

- The bot only responds to direct messages (not groups)
- Users can only view and cancel their own bookings
- Authentication session is stored locally
- No sensitive data is stored in the database

## License

ISC

## Contributing

Feel free to submit issues and pull requests!

## Support

For issues or questions, please open an issue on GitHub.
