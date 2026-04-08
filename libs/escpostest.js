const escpos = require('escpos');
const { app } = require('electron');

// Termal yazıcının bağlantı tipi (USB veya Ethernet)
const deviceType = 'usb'; // 'usb' veya 'network' (ethernet için)

function printReceipt(printerName, data) {
  // Yazıcıya bağlanmak için doğru device'ı seçiyoruz
  let device;
  if (deviceType === 'usb') {
    // USB yazıcıya bağlantı (yazıcı adı ile bağlanabilir)
    device = new escpos.USB();
  } else if (deviceType === 'network') {
    // Ethernet (Network) yazıcıya bağlantı
    const printerIP = '192.168.1.100'; // Yazıcının IP adresi
    device = new escpos.Network(printerIP);
  }

  const printer = new escpos.Printer(device);

  // Yazıcıyı başlatma
  device.open(() => {
    printer
      .align('center')
      .size(2, 2)
      .text(data.header.baslik)  // Başlık
      .size(1, 1)
      .text(data.header.tarih)   // Tarih
      .text(data.header.saat)    // Saat
      .feed(1)
      .line();

    // Ürünleri yazdırma
    data.body.forEach(item => {
      printer
        .align('left')
        .text(`${item.urunadi} - ${item.fiyat}`)
        .text(item.aciklama || '')
        .feed(1)
        .line();
    });

    // Footer (alt kısmı) yazdırma
    printer
      .align('center')
      .text(`Toplam: ${data.footer.toplam}`)
      .text(data.footer.aciklama || '')
      .text(data.footer.garson || '')
      .feed(2)
      .cut()  // Fişi kes
      .close();  // Bağlantıyı kapat
  });
}

// JSON verisini burada kullanıyoruz
const receiptData = {
  "header": {
    "printername": "A7 MiniPrinter",
    "baslik": "AKIN ELEKTRONİK",
    "tarih": "Tarih: 17.03.2023",
    "saat": "Saat: 16:24"
  },
  "body": [
    {
      "urunadi": "Bilgisayar Tamiri",
      "fiyat": "500.00 ₺",
      "aciklama": ""
    }
  ],
  "footer": {
    "toplam": "500.00 ₺",
    "aciklama": "",
    "garson": ""
  }
};

// Elektron uygulamasının hazır olmasını bekleyin ve yazdırma işlemini başlatın
app.whenReady().then(() => {
  printReceipt(receiptData.header.printername, receiptData);
});
