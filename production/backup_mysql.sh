#!/usr/bin/env bash
# ==============================================================================
# Automated Daily MySQL Backup for Food Shop (Oracle Cloud Always Free)
# Keeps the last 14 days of compressed backups
# Schedule in crontab (sudo crontab -e):
# 0 3 * * * /var/www/foodshop/production/backup_mysql.sh > /dev/null 2>&1
# ==============================================================================

set -euo pipefail

BACKUP_DIR="/var/backups/mysql_foodshop"
DATE=$(date +"%Y%m%d_%H%M%S")
DB_NAME="food_shop_db"
DB_USER="foodshop_user"
# Password should be configured in ~/.my.cnf or passed safely
BACKUP_FILE="$BACKUP_DIR/${DB_NAME}_${DATE}.sql.gz"

mkdir -p "$BACKUP_DIR"
chmod 700 "$BACKUP_DIR"

echo "[$(date)] Starting MySQL backup of $DB_NAME..."

# Export compressed database dump (reading credentials from /etc/mysql/debian.cnf or root)
mysqldump --defaults-extra-file=/etc/mysql/backup.cnf \
  --single-transaction \
  --quick \
  --routines \
  --triggers \
  "$DB_NAME" | gzip > "$BACKUP_FILE"

chmod 600 "$BACKUP_FILE"

echo "[$(date)] Backup completed: $BACKUP_FILE ($(du -h "$BACKUP_FILE" | cut -f1))"

# Prune backups older than 14 days
find "$BACKUP_DIR" -type f -name "${DB_NAME}_*.sql.gz" -mtime +14 -exec rm -f {} +
echo "[$(date)] Old backups older than 14 days purged."
