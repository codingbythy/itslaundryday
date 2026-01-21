const { Client, LocalAuth } = require('whatsapp-web.js');
const qrcode = require('qrcode-terminal');
const fs = require('fs');
const cron = require('node-cron');

// Initialize WhatsApp client
const client = new Client({
    authStrategy: new LocalAuth(),
    puppeteer: {
        args: ['--no-sandbox', '--disable-setuid-sandbox']
    }
});

// Database file path
const DB_FILE = './bookings.json';

// Apartment and time slot configuration
const APARTMENTS = Array.from({ length: 10 }, (_, i) => i + 1); // 1-10
const TIME_SLOTS = {
    morning: { label: 'Morning (7AM-12PM)', start: 7, end: 12 },
    afternoon: { label: 'Afternoon (12PM-5PM)', start: 12, end: 17 },
    evening: { label: 'Evening (5PM-10PM)', start: 17, end: 22 }
};

// Load bookings from JSON file
function loadBookings() {
    try {
        const data = fs.readFileSync(DB_FILE, 'utf8');
        return JSON.parse(data);
    } catch (error) {
        return { bookings: [] };
    }
}

// Save bookings to JSON file
function saveBookings(data) {
    fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
}

// Format date to YYYY-MM-DD
function formatDate(date) {
    return date.toISOString().split('T')[0];
}

// Parse date from string
function parseDate(dateStr) {
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) {
        return null;
    }
    return date;
}

// Check if slot is available
function isSlotAvailable(apartment, date, slot) {
    const db = loadBookings();
    const dateStr = formatDate(date);

    return !db.bookings.some(booking =>
        booking.apartment === apartment &&
        booking.date === dateStr &&
        booking.slot === slot
    );
}

// Get available slots for a date
function getAvailableSlots(date) {
    const db = loadBookings();
    const dateStr = formatDate(date);
    const available = {};

    APARTMENTS.forEach(apt => {
        available[apt] = {};
        Object.keys(TIME_SLOTS).forEach(slot => {
            available[apt][slot] = !db.bookings.some(booking =>
                booking.apartment === apt &&
                booking.date === dateStr &&
                booking.slot === slot
            );
        });
    });

    return available;
}

// Book a slot
function bookSlot(phone, apartment, date, slot) {
    const db = loadBookings();
    const dateStr = formatDate(date);

    // Check if slot is available
    if (!isSlotAvailable(apartment, date, slot)) {
        return { success: false, message: 'This slot is already booked.' };
    }

    // Create booking
    const booking = {
        id: Date.now().toString(),
        phone: phone,
        apartment: apartment,
        date: dateStr,
        slot: slot,
        createdAt: new Date().toISOString()
    };

    db.bookings.push(booking);
    saveBookings(db);

    return {
        success: true,
        message: `Booking confirmed!\n\nApartment: ${apartment}\nDate: ${dateStr}\nSlot: ${TIME_SLOTS[slot].label}\n\nYou will receive a reminder 1 hour before your slot.`,
        booking: booking
    };
}

// Cancel a booking
function cancelBooking(phone, bookingId) {
    const db = loadBookings();
    const bookingIndex = db.bookings.findIndex(b =>
        b.id === bookingId && b.phone === phone
    );

    if (bookingIndex === -1) {
        return { success: false, message: 'Booking not found or you don\'t have permission to cancel it.' };
    }

    const booking = db.bookings[bookingIndex];
    db.bookings.splice(bookingIndex, 1);
    saveBookings(db);

    return {
        success: true,
        message: `Booking cancelled!\n\nApartment: ${booking.apartment}\nDate: ${booking.date}\nSlot: ${TIME_SLOTS[booking.slot].label}`
    };
}

// Get user bookings
function getUserBookings(phone) {
    const db = loadBookings();
    return db.bookings.filter(b => b.phone === phone);
}

// Get all upcoming bookings (for reminders)
function getUpcomingBookings() {
    const db = loadBookings();
    const now = new Date();

    return db.bookings.filter(booking => {
        const bookingDate = new Date(booking.date);
        const slotStart = TIME_SLOTS[booking.slot].start;
        bookingDate.setHours(slotStart, 0, 0, 0);

        // Check if booking is in the future
        return bookingDate > now;
    });
}

// Format help message
function getHelpMessage() {
    return `*WhatsApp Laundry Booking Bot*

*Available Commands:*

📅 *!availability <date>*
Check available slots for a specific date
Example: !availability 2026-01-25

🔖 *!book <apartment> <date> <slot>*
Book a laundry slot
- Apartment: 1-10
- Date: YYYY-MM-DD format
- Slot: morning, afternoon, or evening
Example: !book 5 2026-01-25 morning

📋 *!mybookings*
View all your current bookings

❌ *!cancel <booking-id>*
Cancel a booking using its ID
Example: !cancel 1234567890

❓ *!help*
Show this help message

*Time Slots:*
🌅 Morning: 7AM - 12PM
☀️ Afternoon: 12PM - 5PM
🌙 Evening: 5PM - 10PM`;
}

// Format availability message
function formatAvailability(date) {
    const available = getAvailableSlots(date);
    const dateStr = formatDate(date);

    let message = `*Availability for ${dateStr}*\n\n`;

    Object.keys(TIME_SLOTS).forEach(slot => {
        message += `*${TIME_SLOTS[slot].label}*\n`;
        const availableApts = APARTMENTS.filter(apt => available[apt][slot]);

        if (availableApts.length === 0) {
            message += '❌ No apartments available\n\n';
        } else {
            message += `✅ Available: Apartments ${availableApts.join(', ')}\n\n`;
        }
    });

    return message;
}

// Format user bookings
function formatUserBookings(bookings) {
    if (bookings.length === 0) {
        return 'You have no bookings.';
    }

    let message = '*Your Bookings:*\n\n';

    bookings.forEach(booking => {
        message += `📍 Apartment ${booking.apartment}\n`;
        message += `📅 Date: ${booking.date}\n`;
        message += `⏰ Slot: ${TIME_SLOTS[booking.slot].label}\n`;
        message += `🆔 ID: ${booking.id}\n\n`;
    });

    message += 'To cancel a booking, use: !cancel <booking-id>';

    return message;
}

// Handle incoming messages
client.on('message', async (message) => {
    const text = message.body.trim();
    const phone = message.from;

    // Ignore group messages and non-command messages
    if (message.isGroup || !text.startsWith('!')) {
        return;
    }

    const args = text.slice(1).split(' ');
    const command = args[0].toLowerCase();

    try {
        switch (command) {
            case 'help':
                await message.reply(getHelpMessage());
                break;

            case 'availability':
                if (args.length < 2) {
                    await message.reply('Please provide a date.\nUsage: !availability YYYY-MM-DD\nExample: !availability 2026-01-25');
                    return;
                }

                const availDate = parseDate(args[1]);
                if (!availDate) {
                    await message.reply('Invalid date format. Please use YYYY-MM-DD format.');
                    return;
                }

                await message.reply(formatAvailability(availDate));
                break;

            case 'book':
                if (args.length < 4) {
                    await message.reply('Usage: !book <apartment> <date> <slot>\nExample: !book 5 2026-01-25 morning');
                    return;
                }

                const apartment = parseInt(args[1]);
                const bookDate = parseDate(args[2]);
                const slot = args[3].toLowerCase();

                // Validate inputs
                if (!APARTMENTS.includes(apartment)) {
                    await message.reply('Invalid apartment number. Please use 1-10.');
                    return;
                }

                if (!bookDate) {
                    await message.reply('Invalid date format. Please use YYYY-MM-DD format.');
                    return;
                }

                if (!TIME_SLOTS[slot]) {
                    await message.reply('Invalid slot. Please use: morning, afternoon, or evening.');
                    return;
                }

                // Check if date is in the past
                const today = new Date();
                today.setHours(0, 0, 0, 0);
                if (bookDate < today) {
                    await message.reply('Cannot book slots in the past.');
                    return;
                }

                const result = bookSlot(phone, apartment, bookDate, slot);
                await message.reply(result.message);
                break;

            case 'mybookings':
                const userBookings = getUserBookings(phone);
                await message.reply(formatUserBookings(userBookings));
                break;

            case 'cancel':
                if (args.length < 2) {
                    await message.reply('Usage: !cancel <booking-id>\nExample: !cancel 1234567890\n\nUse !mybookings to see your booking IDs.');
                    return;
                }

                const bookingId = args[1];
                const cancelResult = cancelBooking(phone, bookingId);
                await message.reply(cancelResult.message);
                break;

            default:
                await message.reply('Unknown command. Type !help to see available commands.');
        }
    } catch (error) {
        console.error('Error handling message:', error);
        await message.reply('An error occurred while processing your request. Please try again.');
    }
});

// Notification system - Check every minute for upcoming bookings
cron.schedule('* * * * *', async () => {
    const now = new Date();
    const oneHourLater = new Date(now.getTime() + 60 * 60 * 1000);

    const upcomingBookings = getUpcomingBookings();

    for (const booking of upcomingBookings) {
        const bookingDate = new Date(booking.date);
        const slotStart = TIME_SLOTS[booking.slot].start;
        bookingDate.setHours(slotStart, 0, 0, 0);

        // Check if booking is exactly 1 hour away (within 1 minute window)
        const timeDiff = bookingDate.getTime() - now.getTime();
        const oneHour = 60 * 60 * 1000;
        const oneMinute = 60 * 1000;

        if (timeDiff > oneHour - oneMinute && timeDiff <= oneHour) {
            try {
                const message = `🔔 *Reminder*\n\nYour laundry slot is starting in 1 hour!\n\nApartment: ${booking.apartment}\nDate: ${booking.date}\nSlot: ${TIME_SLOTS[booking.slot].label}\n\nSee you at the laundry room!`;

                await client.sendMessage(booking.phone, message);
                console.log(`Reminder sent to ${booking.phone} for booking ${booking.id}`);
            } catch (error) {
                console.error('Error sending reminder:', error);
            }
        }
    }
});

// QR Code generation
client.on('qr', (qr) => {
    console.log('\n=================================');
    console.log('Scan this QR code with WhatsApp:');
    console.log('=================================\n');
    qrcode.generate(qr, { small: true });
});

// Client ready
client.on('ready', () => {
    console.log('\n✅ WhatsApp Laundry Bot is ready!');
    console.log('Notification system is active.');
    console.log('Send !help to the bot for available commands.\n');
});

// Handle authentication failure
client.on('auth_failure', (msg) => {
    console.error('Authentication failed:', msg);
});

// Handle disconnection
client.on('disconnected', (reason) => {
    console.log('Client was disconnected:', reason);
});

// Initialize the client
console.log('Starting WhatsApp Laundry Bot...');
client.initialize();
