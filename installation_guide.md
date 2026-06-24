# Persian Darbar POS - Installation & Deployment Guide

This guide describes how to install and run the Persian Darbar POS system on a new computer (e.g., the billing counter Admin PC) and network waiter devices.

---

## Architecture FAQ

### 1. If I install this software, should I also install the database into the same computer?
**Answer**: 
- **Yes, on the Main Admin Computer (Recommended Setup)**: The database (PostgreSQL) must be installed on the **Main Admin Computer** because it acts as the local host/server. 
- **No, on the Waiter Mobiles**: Waiter mobile phones do not need PostgreSQL installed. They are client devices that connect over the local WiFi network directly to the Admin computer's IP address (e.g., `http://192.168.1.5:5173`).
- **No, on multiple terminals if using Cloud**: If you choose to host the database on the Cloud (e.g., AWS RDS, Supabase, Neon), you do not need to install PostgreSQL on any local machine. You would simply change the database connection URL in the configuration.

---

## Installation Steps (on the Admin PC)

### Step 1: Install Prerequisites
1. **Node.js**: Download and install Node.js (Version 18 or above recommended) from [nodejs.org](https://nodejs.org/).
2. **PostgreSQL**: Download and install PostgreSQL Database Server (Version 14 or above recommended) from [postgresql.org](https://www.postgresql.org/).
   - During the PostgreSQL installation, note down the **Port** (default: `5432`) and the **Password** you set for the default `postgres` user.

### Step 2: Create the Database
1. Open **pgAdmin** (installed with PostgreSQL) or connect via terminal.
2. Create a new empty database named `pd_mandhi`.

### Step 3: Configure Environment Variables
1. Navigate to the `server` directory.
2. Locate or create a file named `.env`.
3. Open `.env` in a text editor and configure the database connection URL:
   ```env
   DATABASE_URL="postgresql://postgres:<your-postgres-password>@localhost:5432/pd_mandhi?schema=public"
   ```
   *(Replace `<your-postgres-password>` with the password you configured during PostgreSQL installation.)*

### Step 4: Run the Automated Setup
1. Double-click the `Persian Darbar Setup.bat` file in the main folder.
2. This script will automatically:
   - Check if Node.js is installed.
   - Install all backend dependencies.
   - Sync the database schema structure with your local PostgreSQL database.
   - Seed the initial products catalog and cashier accounts.
   - Install all frontend UI dependencies.
   - Generate a native `.ico` application icon from the restaurant's logo.
   - Create a desktop shortcut named **"Persian Darbar"** on your Desktop with the custom logo icon.

---

## Running the Application

1. Double-click the **"Persian Darbar"** shortcut created on your Desktop.
2. This will:
   - Start both backend and frontend servers silently in the background (no console terminal windows will be shown).
   - Automatically open the POS in its own standalone borderless desktop window (without browser tabs or address bars), running exactly like native installed software.

---

## Connecting Waiter Mobiles (via WiFi)

You can connect waiter devices using either the mobile web browser or by installing the native Android APK.

### Option A: Install the Native Android APK (Recommended)
1. Copy the `pqm-pos.apk` file from the root directory of this project to the waiters' Android mobile phones.
2. Tap the APK file on the phone to install it. (You may need to allow installation from unknown sources).
3. Open the **Persian Qureshi Mandi POS** app on the mobile device.
4. Input the local IPv4 Address of the Admin PC (e.g., `192.168.1.5`) and tap **Connect & Open POS**.

### Option B: Use the Web Browser
1. Open the web browser on the waiter's mobile device.
2. Navigate to:
   ```
   http://<admin-pc-ip>:5173
   ```
   *(For example: `http://192.168.1.5:5173`)*
3. Log in using a cashier or waiter account.

---

## Troubleshooting Connection Issues

If the mobile app says **"Cannot reach server"** or the browser times out when connecting:

### 1. Check Windows Firewall Settings
The automated setup script attempts to add a Windows Firewall inbound rule for ports `5000` (API) and `5173` (Frontend Web App). If this failed or was blocked, you can add it manually:
- Open PowerShell as **Administrator** on the Admin PC and run:
  ```powershell
  New-NetFirewallRule -DisplayName "Persian Qureshi Mandi POS Server" -Direction Inbound -LocalPort 5000,5173 -Protocol TCP -Action Allow
  ```

### 2. Verify Windows Network Profile
Windows Firewall might block incoming connections if your WiFi network is set to **"Public"** instead of **"Private"**:
- Click the WiFi icon in the Windows taskbar, click **Properties** under the connected network, and change the Network Profile Type to **Private**.

### 3. Ensure same WiFi / Subnet
Both the Admin PC and the waiter mobile devices must be connected to the exact same WiFi router (or access point) and be on the same subnet (e.g. both IPs starting with `192.168.1.x`).
