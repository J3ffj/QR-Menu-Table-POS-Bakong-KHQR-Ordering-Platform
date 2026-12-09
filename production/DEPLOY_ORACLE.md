# 🚀 Step-by-Step Oracle Cloud Always Free VM Deployment Guide

This guide walks you through setting up your **Node.js Express Backend** and **MySQL Community Server** on an **Oracle Cloud Always Free Ubuntu VM** ($0/year forever).

---

## 1. Create Your Free Oracle VM (In Oracle Cloud Web Console)

1. Sign in to your [Oracle Cloud Console](https://cloud.oracle.com/).
2. Click **Create a VM instance**.
3. **Image and Shape**:
   * **Image**: `Ubuntu 22.04 LTS` (or `Ubuntu 24.04 LTS`).
   * **Shape**: 
     * **Option A (Recommended)**: `Ampere (ARM)` `VM.Standard.A1.Flex` with **1 to 2 OCPUs** and **6 to 12 GB RAM** (Always Free eligible).
     * **Option B**: `Specialty and legacy` > `VM.Standard.E2.1.Micro` (AMD, 1 OCPU, 1 GB RAM, Always Free).
4. **Networking**:
   * Select default VCN and public subnet.
   * Assign a public IPv4 address: **Yes**.
5. **Add SSH keys**:
   * Choose **Generate a key pair for me** and click **Save Private Key** (save `ssh-key.key` to your computer).
6. Click **Create**.
7. Once state is **Running**, copy the **Public IP Address** (e.g. `123.45.67.89`).

---

## 2. Open Ports 80 and 443 in Oracle VCN Security List

1. In Oracle Console, go to **Networking > Virtual Cloud Networks > your VCN**.
2. Click on the **Public Subnet**, then click on its **Default Security List**.
3. Click **Add Ingress Rules**:
   * **Source Type**: CIDR
   * **Source CIDR**: `0.0.0.0/0`
   * **IP Protocol**: TCP
   * **Destination Port Range**: `80,443`
   * **Description**: `HTTP and HTTPS for Nginx`
4. Click **Add Ingress Rules**.
*(Note: Keep port 3306 closed to the outside so MySQL remains 100% private).*

---

## 3. Connect to Your VM & Configure Ubuntu Firewall

From your local computer (PowerShell or Terminal):
```bash
ssh -i "path/to/ssh-key.key" ubuntu@<YOUR_ORACLE_PUBLIC_IP>
```

Once connected inside the Ubuntu terminal, run:
```bash
# Update Ubuntu packages
sudo apt update && sudo apt upgrade -y

# Allow HTTP and HTTPS in Ubuntu's built-in iptables rules
sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 80 -j ACCEPT
sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 443 -j ACCEPT
sudo netfilter-persistent save
```

---

## 4. Install Node.js LTS, MySQL 8, Nginx, and PM2

```bash
# Install MySQL Server, Nginx, and Git
sudo apt install -y mysql-server nginx git curl

# Install Node.js 20 LTS (ARM64 native)
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs

# Install PM2 Process Manager globally
sudo npm install -g pm2
```

---

## 5. Setup MySQL Database & User

Open the MySQL shell:
```bash
sudo mysql
```

Run these SQL commands (replace the password with your own secure password):
```sql
CREATE DATABASE food_shop_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE USER 'foodshop_user'@'127.0.0.1' IDENTIFIED BY 'MySecretPass168!';
GRANT ALL PRIVILEGES ON food_shop_db.* TO 'foodshop_user'@'127.0.0.1';

FLUSH PRIVILEGES;
EXIT;
```

Verify that MySQL binds ONLY to `127.0.0.1` so it is never accessible publicly:
```bash
sudo grep -i "bind-address" /etc/mysql/mysql.conf.d/mysqld.cnf
# Should show: bind-address = 127.0.0.1
sudo systemctl enable mysql
```

---

## 6. Upload Project Backend to the VM

On the VM:
```bash
sudo mkdir -p /var/www/foodshop
sudo chown -R ubuntu:ubuntu /var/www/foodshop
```

From your local machine (using `scp`):
```bash
scp -i "path/to/ssh-key.key" -r "c:\Users\ASUS\Desktop\menu\backend" ubuntu@<YOUR_ORACLE_PUBLIC_IP>:/var/www/foodshop/
scp -i "path/to/ssh-key.key" -r "c:\Users\ASUS\Desktop\menu\production" ubuntu@<YOUR_ORACLE_PUBLIC_IP>:/var/www/foodshop/
```

Back on the VM:
```bash
cd /var/www/foodshop/backend
npm install --production

# Create logs directory
mkdir -p logs

# Create .env from template
cp /var/www/foodshop/production/.env.production.example /var/www/foodshop/backend/.env
nano /var/www/foodshop/backend/.env
# Put in your DB_PASSWORD ('MySecretPass168!') and random JWT_SECRET.
```

---

## 7. Start Backend with PM2 (Auto-Recovery on Reboot)

```bash
cd /var/www/foodshop/backend
pm2 start ecosystem.config.cjs
pm2 save

# Enable automatic start on server reboot
pm2 startup systemd
# Copy and run the sudo env PATH=... line that PM2 prints on your screen
```

Test that the backend is responding locally:
```bash
curl http://127.0.0.1:5000/api/health
# Output: {"status":"online","timestamp":...,"system":"Food Shop..."}
```

---

## 8. Configure Nginx & Free SSL

1. Copy the Nginx configuration:
```bash
sudo cp /var/www/foodshop/production/nginx.conf /etc/nginx/sites-available/foodshop
sudo nano /etc/nginx/sites-available/foodshop
# Replace 'api.yourdomain.com' with your domain or Oracle Public IP
```

2. Enable the site:
```bash
sudo ln -s /etc/nginx/sites-available/foodshop /etc/nginx/sites-enabled/
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl reload nginx
```

3. Enable free Let's Encrypt HTTPS SSL (if you pointed a domain like `api.yourdomain.com` to the Oracle IP):
```bash
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d api.yourdomain.com
```

---

## 9. Enable Automated Nightly MySQL Backups

```bash
# Create MySQL backup credentials file for passwordless safe dumps
sudo bash -c 'cat > /etc/mysql/backup.cnf << EOF
[client]
user=foodshop_user
password=MySecretPass168!
host=127.0.0.1
EOF'
sudo chmod 600 /etc/mysql/backup.cnf

# Make backup script executable
chmod +x /var/www/foodshop/production/backup_mysql.sh

# Test a backup run
/var/www/foodshop/production/backup_mysql.sh

# Schedule at 3:00 AM every night
(crontab -l 2>/dev/null; echo "0 3 * * * /var/www/foodshop/production/backup_mysql.sh > /dev/null 2>&1") | crontab -
```

Your backend and MySQL database are now fully installed, secure, persistent, and running for $0/year!
