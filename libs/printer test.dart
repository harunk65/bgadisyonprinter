const { exec } = require('child_process');
const usb = require('usb');  // node-usb kütüphanesini kullanıyoruz
const net = require('net');  // Ethernet için
const { Buffer } = require('buffer');
const Jimp = require('jimp'); // Resimleri işlemek için
const { encode } = require('qr-image'); // QR kod oluşturma

// ESC/POS komutları
const ESC = 27;
const GS = 29;
const LF = 10; // Satır sonu
const GS_l = 108;
const GS_P = 80;

// Barkod komutları
const BARCODE_COMMAND = Buffer.from([ESC, 107]);

class ThermalPrinter {
  constructor(printerName) {
    this.printerName = printerName;
    this.connectionType = null;
    this.port = null;
    this.device = null;  // node-usb cihaz nesnesi
    this.baudRate = 9600; // USB bağlantı hızı

    // Asenkron fonksiyonları sırasıyla çalıştır
    this.initPrinter().then(() => {
      console.log("constructor(printerName):Yazıcı başlatıldı ve bağlantı türü ayarlandı.");
    }).catch((err) => {
      console.error("constructor(printerName):Yazıcı başlatılamadı:", err);
    });
  }

  // Yazıcı bilgilerini alın ve bağlantı türünü otomatik belirleyin
  initPrinter() {
    return new Promise((resolve, reject) => {
      this.getPrinterPort(this.printerName)
        .then((options) => {
          this.connectionType = options.connectionType;
          this.port = options.port;
          console.log(`initPrinter():Yazıcıya bağlanmak için kullanılan port: ${this.port} connectionType: ${this.connectionType}`);
          resolve(); // Bağlantı bilgisi başarıyla alındı
        })
        .catch((err) => {
          reject('initPrinter():Yazıcı bilgileri alınırken hata:', err);
        });
    });
  }

  // Yazıcıya bağlanma
  connect() {
    console.log("connect():connect çalıştırıldı");
    if (this.connectionType === 'usb') {
      console.log("connect():usb seçildi");
      // USB cihazlarını listele
      usb.getDeviceList().forEach(device => {
        console.log(device.deviceDescriptor);
      });
      console.log(`(${this.port.vendorId}, ${this.port.productId})`);
      return new Promise((resolve, reject) => {
        if (!this.port) {
          reject("connect(): Port bilgisi tanımlanmadı.");
          return;
        }

        // USB cihazına bağlan
        const device = usb.findByIds(this.port.vendorId, this.port.productId);
        
        if (!device) {
          reject("connect(): Yazıcı USB cihazı bulunamadı.");
          return;
        }

        this.device = device;
        device.open();

        device.on('attach', () => {
          console.log('connect(): Yazıcıya USB ile bağlanıldı!');
          resolve();
        });

        device.on('detach', () => {
          console.log('connect(): Yazıcıdan bağlantı kesildi!');
          reject('Yazıcıdan bağlantı kesildi.');
        });

        device.on('error', (err) => {
          console.error('connect(): Yazıcıya bağlanırken hata oluştu:', err);
          reject(err);
        });
      });
    } else if (this.connectionType === 'ethernet') {
      return new Promise((resolve, reject) => {
        this.port = new net.Socket();
        this.port.connect(9100, this.port, () => {
          console.log('connect():Yazıcıya Ethernet ile bağlanıldı!');
          resolve();
        });

        this.port.on('error', (err) => {
          console.error('connect():Yazıcıya bağlanırken hata oluştu:', err);
          reject(err);
        });
      });
    } else {
      return Promise.reject(`connect():Geçersiz bağlantı türü this.connectionType=${this.connectionType}`);
    }
  }

  // Yazıcı portunu ve bağlantı türünü almak
  getPrinterPort(printerName) {
    console.log("getPrinterPort(printerName):Sorgulanan Printer Name="+printerName);
    try {
      return new Promise((resolve, reject) => {
        exec(`wmic printer where "name='${printerName}'" get portname`, (error, stdout) => {
          if (error) {
            reject(`getPrinterPort(printerName):Error: ${error.message}`);
            return;
          }
          console.log("wmic sonucu="+stdout);
          const lines = stdout.split('\n').map(line => line.trim()).filter(line => line.length > 0);
          // lines[1]'in var olup olmadığını kontrol et
          if (!lines[1]) {
            reject("getPrinterPort(printerName):Yazıcı bilgileri bulunamadı.");
            return;
          }
          const printerInfo = lines[1]; // İkinci satırda yazıcı bilgisi
          console.log(printerInfo); // printerInfo'yu kontrol et
          const parts = printerInfo.split(/\s+/); // Ayrılacak boşluklara göre
          const portName = parts[0];
          console.log("getPrinterPort(printerName):PortName="+portName);
          // IP adresi olup olmadığını kontrol et
          const ipRegex = /^(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/;
          
          // IP adresi olup olmadığını kontrol et
          const connectionType = ipRegex.test(portName) ? 'ethernet' : 'usb';
            if(connectionType=='usb'){
              try {
                const p=usb.getDeviceList();
                console.log(`usb.getDeviceList():${p}`);
                // Bağlı USB cihazlarını listele
                p.forEach(device => {
                  const descriptor = device.deviceDescriptor;
                  console.log(descriptor);
                  console.log(`device.deviceDescriptor:${descriptor}`);
                  // Cihaz bilgilerini al
                  device.open();

                  const deviceName = device.deviceDescriptor.iProduct;
                  console.log(`Found device: ${deviceName}`);

                  // Yazıcı adıyla eşleşen cihazı bul
                  if (deviceName && deviceName.includes(this.printerName)) {
                    console.log(`Eşleşen yazıcı bulundu: ${deviceName}`);
                    this.device = device;
                    resolve({
                      vendorId: descriptor.idVendor,
                      productId: descriptor.idProduct
                    });
                  }
                });
              } catch (error) {
                console.log(error);
                reject(error);
              }
              
          }else{
            resolve({
              port: { vendorId: 0x1234, productId: 0x5678 }, // USB port bilgilerini belirleyin
              connectionType
            });
          }
          
        });
      });
    } catch (error) {
        console.log(error);
    }
  }

  // Yazıcıya metin yazdırma
  printText(text) {
    const textBuffer = Buffer.from(text + String.fromCharCode(LF)); // Satır sonu ekle

    return new Promise((resolve, reject) => {
      this.port.write(textBuffer, (err) => {
        if (err) {
          console.error('Yazdırma hatası:', err);
          reject(err);
        } else {
          console.log('Yazdırma başarılı');
          resolve();
        }
      });
    });
  }

  // Yazıcıyı kesme komutu gönderme (çekirdek komutları)
  cutPaper() {
    const cutCommand = Buffer.from([ESC, 86, 66, 0]); // ESC + 'V' + 66 (kesme komutu)
    return new Promise((resolve, reject) => {
      this.port.write(cutCommand, (err) => {
        if (err) {
          console.error('Kesme komutu hatası:', err);
          reject(err);
        } else {
          console.log('Yazıcı kağıdını kesti.');
          resolve();
        }
      });
    });
  }

  // Yazıcıyı kapama
  close() {
    return new Promise((resolve, reject) => {
      this.port.close((err) => {
        if (err) {
          console.error('Bağlantı kapatma hatası:', err);
          reject(err);
        } else {
          console.log('Bağlantı kapatıldı.');
          resolve();
        }
      });
    });
  }

  // Barkod yazdırma
  printBarcode(data, type = 'EAN13') {
    return new Promise((resolve, reject) => {
      const barcodeBuffer = Buffer.from([ESC, 107, data.length, ...Buffer.from(data)]); // Barkod komutları
      this.port.write(barcodeBuffer, (err) => {
        if (err) {
          console.error('Barkod yazdırma hatası:', err);
          reject(err);
        } else {
          console.log('Barkod yazdırıldı.');
          resolve();
        }
      });
    });
  }

  // QR kod yazdırma
  printQRCode(data) {
    return new Promise((resolve, reject) => {
      const qrBuffer = Buffer.from([ESC, GS, 33, 49, 65, 3, ...Buffer.from(data)]);
      this.port.write(qrBuffer, (err) => {
        if (err) {
          console.error('QR Kod yazdırma hatası:', err);
          reject(err);
        } else {
          console.log('QR kod yazdırıldı.');
          resolve();
        }
      });
    });
  }

  // Resim yazdırma
  printImage(imagePath) {
    return new Promise((resolve, reject) => {
      Jimp.read(imagePath)
        .then((image) => {
          image.resize(256, Jimp.AUTO); // Resmi yazıcıya uygun şekilde boyutlandır
          const bitmap = image.bitmap;
          const width = bitmap.width;
          const height = bitmap.height;

          const pixels = [];
          for (let y = 0; y < height; y++) {
            let row = [];
            for (let x = 0; x < width; x++) {
              const pixel = bitmap.getPixelColor(x, y);
              const rgb = Jimp.intToRGBA(pixel);
              row.push(rgb.r < 128 ? 0 : 1); // Siyah/beyaz resim oluştur
            }
            pixels.push(row);
          }

          // Resmi yazıcıya gönder
          const imageBuffer = this.createRasterImageBuffer(pixels, width, height);
          this.port.write(imageBuffer, (err) => {
            if (err) {
              console.error('Resim yazdırma hatası:', err);
              reject(err);
            } else {
              console.log('Resim yazdırıldı.');
              resolve();
            }
          });
        })
        .catch((err) => {
          console.error('Resim işlenirken hata oluştu:', err);
          reject(err);
        });
    });
  }

  // Raster resim için veri oluşturma
  createRasterImageBuffer(pixels, width, height) {
    const buffer = [];
    const rowLength = Math.ceil(width / 8);  // 8 pikselde bir byte
    for (let y = 0; y < height; y++) {
      let row = 0;
      for (let x = 0; x < width; x++) {
        if (pixels[y][x]) {
          row |= (1 << (7 - x % 8));  // Bir byte'ı oluşturuyoruz
        }
        if (x % 8 === 7 || x === width - 1) {
          buffer.push(row);
          row = 0;
        }
      }
    }

    return Buffer.from(buffer);
  }
}

module.exports = ThermalPrinter;
