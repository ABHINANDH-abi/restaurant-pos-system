const net = require('net');

/**
 * Sends raw ESC/POS commands to a Network Thermal Printer
 * @param {Object} order The order payload
 */
function printKOT(order) {
  return new Promise((resolve, reject) => {
    // 192.168.1.3:9100 is the Kitchen Printer
    const KITCHEN_PRINTER_IP = "192.168.1.3";
    const KITCHEN_PRINTER_PORT = 9100;

    const client = new net.Socket();
    
    // Set timeout to avoid hanging the server if printer is offline
    client.setTimeout(3000);

    client.on('timeout', () => {
      console.error('Printer connection timed out');
      client.destroy();
      reject(new Error('Printer connection timed out'));
    });

    client.on('error', (err) => {
      console.error('Printer connection error:', err.message);
      reject(err);
    });

    client.connect(KITCHEN_PRINTER_PORT, KITCHEN_PRINTER_IP, () => {
      // ESC/POS Commands
      const ESC = '\x1b';
      const GS = '\x1d';
      
      const INIT = ESC + '@';
      const ALIGN_CENTER = ESC + 'a\x01';
      const ALIGN_LEFT = ESC + 'a\x00';
      const BOLD_ON = ESC + 'E\x01';
      const BOLD_OFF = ESC + 'E\x00';
      const SIZE_DOUBLE = GS + '!\x11'; // Double width & height
      const SIZE_NORMAL = GS + '!\x00';
      const CUT_PAPER = GS + 'V\x41\x10'; // Partial cut

      // Build receipt string
      let data = INIT;
      data += ALIGN_CENTER;
      data += BOLD_ON;
      data += SIZE_DOUBLE;
      data += 'KITCHEN TICKET\n\n';
      
      data += SIZE_NORMAL;
      data += ALIGN_LEFT;
      
      const date = new Date().toLocaleString();
      data += `Time: ${date}\n`;
      data += `Type: ${order.order_type || 'Dine In'}\n`;
      if (order.table_number) {
        data += `Table: ${order.table_number}\n`;
      }
      if (order.employee_name) {
        data += `Waiter: ${order.employee_name}\n`;
      }
      
      data += '------------------------------------------\n';
      data += BOLD_ON;
      
      // Items
      if (order.items && order.items.length > 0) {
        order.items.forEach(item => {
          const qty = item.quantity || item.qty || 1;
          const name = item.name || item.product_name || `Item #${item.product_id || item.id}`;
          data += `${qty} x  ${name}\n`;
        });
      }
      
      data += BOLD_OFF;
      data += '------------------------------------------\n';
      
      if (order.notes) {
        data += `Notes:\n${order.notes}\n`;
      }
      
      data += '\n\n\n\n\n'; // Feed lines before cut
      data += CUT_PAPER;

      // Send to printer
      client.write(data, 'latin1', () => {
        client.destroy();
        resolve();
      });
    });
  });
}

module.exports = { printKOT };
