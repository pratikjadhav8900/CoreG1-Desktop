# CoreG1 Pharmacy - Modern Desktop Application

![CoreG1 Pharmacy](https://img.shields.io/badge/Version-1.0.0-blue)
![Electron](https://img.shields.io/badge/Electron-28.0-green)
![React](https://img.shields.io/badge/React-18.2-blue)

Modern desktop pharmacy management system built with Electron, React, and SQLite.

## ✨ Features

- ✅ **Offline-First** - Works completely offline, no internet required
- ✅ **Modern UI/UX** - Beautiful glassmorphism design with smooth animations
- ✅ **Fast & Reliable** - SQLite database for instant data access
- ✅ **Complete Management** - Products, Sales, Purchases, Inventory, Customers
- ✅ **Reports & Analytics** - Comprehensive business insights
- ✅ **Auto-Backup** - Automatic daily database backups
- ✅ **Cross-Platform** - Windows, Mac, Linux support

## 🚀 Quick Start

### Prerequisites

- Node.js 18+ and npm
- Windows 10/11 (or Mac/Linux)

### Installation

1. **Install Dependencies**

```bash
# Install root dependencies
npm install

# Install renderer dependencies
cd renderer
npm install
cd ..
```

2. **Run Development Mode**

```bash
npm run dev
```

This will start both the Electron app and the React dev server.

3. **Build for Production**

```bash
# Build Windows installer
npm run build:win

# Build portable version
npm run build:portable
```

The installer will be in the `dist/` folder.

## 📁 Project Structure

```
CoreG1-Desktop/
├── main/                    # Electron main process
│   ├── main.js             # Application entry
│   ├── database.js         # SQLite manager
│   ├── ipc-handlers.js     # IPC handlers
│   └── preload.js          # Preload script
│
├── renderer/                # React frontend
│   ├── src/
│   │   ├── components/     # UI components
│   │   ├── pages/          # Page components
│   │   ├── styles/         # CSS files
│   │   └── App.jsx         # Root component
│   └── package.json
│
├── database/                # Database files
│   └── schema.sql          # Database schema
│
├── migrations/              # Data migration tools
│   └── dbf-to-sqlite.js    # DBF migration script
│
└── package.json
```

## 🔧 Development

### Available Scripts

```bash
# Development mode (hot reload)
npm run dev

# Build for production
npm run build

# Build Windows installer
npm run build:win

# Migrate DBF data to SQLite
npm run migrate:dbf
```

### Environment Variables

The app uses `electron-store` for settings. No environment variables needed!

## 📊 Database

The application uses **SQLite** for data storage:

- **Location**: `%APPDATA%/coreg1-desktop/coreg1.db` (Windows)
- **Backups**: `%APPDATA%/coreg1-desktop/backups/`
- **Schema**: See `database/schema.sql`

### Tables

- `products` - Product master data
- `inventory` - Stock tracking (batch-wise)
- `sales` / `sale_items` - Sales transactions
- `purchases` / `purchase_items` - Purchase orders
- `customers` - Customer database
- `suppliers` - Supplier database
- `ledger` - Account ledger
- `users` - User management
- `settings` - Application settings

## 🎨 UI/UX Features

- **Glassmorphism** - Frosted glass effects
- **Dark Mode** - Eye-friendly dark theme
- **Smooth Animations** - Framer Motion transitions
- **Responsive** - Adapts to window size
- **Custom Scrollbars** - Styled scrollbars
- **Premium Typography** - Inter font family

## 📦 Modules

### 1. Dashboard
- Real-time sales metrics
- Low stock alerts
- Expiry notifications
- Sales charts

### 2. Products
- Product CRUD operations
- Batch tracking
- Stock monitoring
- Quick search

### 3. Sales & Billing
- Quick billing interface
- GST calculations
- Invoice generation
- Payment tracking

### 4. Purchases
- Purchase orders
- Goods receipt
- Supplier management
- Batch entry

### 5. Inventory
- Real-time stock levels
- Batch-wise tracking
- Stock adjustments
- Expiry alerts

### 6. Customers
- Customer database
- Credit management
- Purchase history
- Ledger tracking

### 7. Reports
- Sales reports
- Purchase reports
- Stock reports
- GST reports
- PDF/Excel export

### 8. Settings
- Company information
- User management
- Backup settings
- Preferences

## 🔄 Data Migration

To migrate data from the legacy DBF system:

```bash
# Step 1: Extract DBF files (using Python script in d:\CoreG1-Desktop\modernization)
cd d:\CoreG1-Desktop\modernization
python dbf_extractor.py

# Step 2: Run migration to SQLite
cd d:\CoreG1-Desktop
npm run migrate:dbf
```

## 🛠️ Technologies

- **Desktop**: Electron 28
- **Frontend**: React 18, Vite
- **Database**: SQLite (better-sqlite3)
- **UI**: Tailwind CSS, Framer Motion
- **Charts**: Recharts
- **Icons**: Lucide React
- **Forms**: React Hook Form

## 📝 Default Credentials

- **Username**: admin
- **Password**: admin123

⚠️ **IMPORTANT**: Change the default password after first login!

## 🔒 Security

- Local database (no cloud exposure)
- Encrypted settings storage
- User authentication
- Audit logging
- Automatic backups

## 🐛 Troubleshooting

### App won't start
- Check if Node.js 18+ is installed
- Delete `node_modules` and run `npm install` again
- Check console for error messages

### Database errors
- Check if database file exists in AppData
- Try deleting the database (it will recreate with default schema)
- Check file permissions

### Build errors
- Ensure all dependencies are installed
- Run `npm run build` from the root directory
- Check `dist/` folder for output

## 📞 Support

For issues and questions:
- Check the documentation
- Review error logs in `%APPDATA%/coreg1-desktop/logs/`
- Contact: support@coreg1.com

## 📄 License

Proprietary - All Rights Reserved © 2025 CoreG1 Pharmacy

---

**Built with ❤️ for modern pharmacy management**
