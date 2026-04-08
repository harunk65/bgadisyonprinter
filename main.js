process.env.USB_DEBUG = '1';

const { app, BrowserWindow, ipcMain } = require("electron");
const { exec } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');
const ThermalPrinter = require(path.join(__dirname, 'libs', 'ThermalPrinter'));

const escpos = require('escpos');
// escpos için gerekli adapterler
escpos.USB = require('escpos-usb');
escpos.Network = require('escpos-network');

let savedCredentials = null;
let mainWindow; // Window referansını tutalım

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1024,
    height: 768,
    frame: true,
    resizable: true,
    title:"",
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false // Buraya dikkat edin
    },
  });
  mainWindow.setMenuBarVisibility(false);
  mainWindow.loadFile("index.html");
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});


function checkProgramInstalled(programName) {
  return new Promise((resolve, reject) => {

    // Güvenlik: tek tırnak kaçır
    programName = programName.replace(/'/g, "''");

    const cmd = `powershell -NoProfile -Command "Get-WmiObject Win32_Product | Where-Object { $_.Name -like '*${programName}*' } | Select-Object Version"`;

    exec(cmd, (error, stdout) => {
      if (error) {
        reject(`Error: ${error.message}`);
        return;
      }

      const versionMatch = stdout.match(/(\d+\.\d+\.\d+)/);
      if (versionMatch) {
        resolve(versionMatch[0]);
      } else {
        resolve(null);
      }
    });

  });
}

// Oturum açma işlemi başarılı olduğunda, yeni sayfa yüklemek için handler
ipcMain.handle('load_html', async () => {
  try {
      await mainWindow.loadFile("pages.html");  // Sayfa yükle
  } catch (error) {
      console.error('Sayfa yükleme hatası:', error);
  }
});

// Renderer'dan mail ve şifreyi al
ipcMain.on('save_credentials', (event, credentials) => {
  savedCredentials = credentials;
});

// Başka bir sayfada, saklanan mail ve şifreyi almak
ipcMain.handle('get_credentials', () => {
  return savedCredentials;
});

ipcMain.handle('check-program', async (event, programName) => {
  try {
    const version = await checkProgramInstalled(programName);
    return version ? `Yüklü, Versiyon: ${version}` : 'Yüklenmemiş';
  } catch (error) {
    return error;
  }
});



function ProgramInstalledExe(dosyaYolu) {
  return new Promise((resolve, reject) => {
    exec(`"${dosyaYolu}"`, (error, stdout) => {
      if (error) {
        reject(`Error: ${error.message}`);
        return;
      }
      resolve(stdout);
    });
  });
}


ipcMain.handle('install-exe-program', async (event, dosyaYolu) => {
  try {
    const sonuc = await ProgramInstalledExe(dosyaYolu);
    return sonuc;
  } catch (error) {
    return error;
  }
});

function ProgramInstalledMsi(dosyaYolu) {
  return new Promise((resolve, reject) => {
    exec(`msiexec /i "${dosyaYolu}"`, (error, stdout) => {
      if (error) {
        reject(`Error: ${error.message}`);
        return;
      }
      resolve(stdout);
    });
  });
}


ipcMain.handle('install-msi-program', async (event, dosyaYolu) => {
  try {
    const sonuc = await ProgramInstalledMsi(dosyaYolu);
    return "İşlem tamamlandı.";
  } catch (error) {
    return error;
  }
});


function listPrinters() {
  return new Promise((resolve, reject) => {

    const cmd = `powershell -NoProfile -Command "Get-WmiObject Win32_Printer | Select-Object Name,DeviceID,PortName"`;

    exec(cmd, (error, stdout) => {
      if (error) {
        reject(`Error: ${error.message}`);
        return;
      }

      if (stdout) {
        resolve(stdout);
      }
    });

  });
}

ipcMain.handle('list-printers', async (event) => {
  try {
    const sonuc = await listPrinters();
    return sonuc;
  } catch (error) {
    return error;
  }
});



function getPrinters(printerName) {
  return new Promise((resolve, reject) => {

    let psCommand = `Get-WmiObject Win32_Printer`;

    // Eğer printerName varsa filtre ekle (WMIC'teki where mantığı)
    if (printerName) {
      psCommand += ` | Where-Object { $_.Name -eq '${printerName}' }`;
    }

    psCommand += ` | Select-Object Name,DeviceID,PortName`;

    exec(`powershell -NoProfile -Command "${psCommand}"`, (error, stdout) => {
      if (error) {
        reject(`Error: ${error.message}`);
        return;
      }

      if (stdout) {
        resolve(stdout);
      }
    });

  });
}

ipcMain.handle('get-printers', async (event,printerName) => {
  try {
    const sonuc = await getPrinters(printerName);
    return sonuc;
  } catch (error) {
    return error;
  }
});

function removePrinter(deviceId) {
  return new Promise((resolve, reject) => {

    deviceId = deviceId.replace(/'/g, "''");

    const cmd = `powershell -NoProfile -Command "(Get-WmiObject Win32_Printer | Where-Object { $_.DeviceID -eq '${deviceId}' }).Delete()"`;

    exec(cmd, (error, stdout) => {
      if (error) {
        reject(`Error: ${error.message}`);
        return;
      }

      resolve(stdout || "Printer silindi");
    });

  });
}

ipcMain.handle('remove-printer', async (event,deviceId) => {
  try {
    const sonuc = await removePrinter(deviceId);
    restartSpooler();
    return sonuc;
  } catch (error) {
    return error;
  }
});

// Print Spooler hizmetini durdur
function stopSpooler(callback) {
  exec('net stop spooler', (error, stdout, stderr) => {
    if (error) {
      console.error(`Hata: ${stderr}`);
      return callback(error);
    }
    console.log(stdout);
    callback(null);
  });
}

// Print Spooler hizmetini başlat
function startSpooler(callback) {
  exec('net start spooler', (error, stdout, stderr) => {
    if (error) {
      console.error(`Hata: ${stderr}`);
      return callback(error);
    }
    console.log(stdout);
    callback(null);
  });
}

// Hizmeti durdur ve sonra başlat
function restartSpooler() {
  stopSpooler((err) => {
    if (err) return;

    // Durdurulduktan sonra başlat
    startSpooler((err) => {
      if (err) return;
      console.log('Print Spooler hizmeti başarıyla yeniden başlatıldı.');
    });
  });
}
function Yazdireski(printerName, data) {
  return new Promise((resolve, reject) => {
    const printer = new ThermalPrinter(printerName);

    // Printer'ı başlatmak için initPrinter fonksiyonunu bekleyelim
    printer.initPrinter()
      /*.then(() => {
        // Bağlantı türünü ve portu öğrendik, şimdi connect fonksiyonunu çağırabiliriz
        return printer.connect();
      })*/
      .then(() => {
        console.log("Yazıcıya bağlanıldı.");
        // Başlık Bilgilerini Yazdırma
        const { header, body, footer } = data;
        const { baslik, tarih, saat } = header;

        return printer.printText(baslik)
          .then(() => printer.printText(tarih))
          .then(() => printer.printText(saat))
          .then(() => {
            body.forEach((item) => {
              return printer.printText(`${item.urunadi} - ${item.fiyat}`)
                .then(() => {
                  if (item.aciklama) {
                    return printer.printText(`Açıklama: ${item.aciklama}`);
                  }
                });
            });
          })
          .then(() => {
            const { toplam, aciklama, garson } = footer;

            return printer.printText(`Toplam: ${toplam}`)
              .then(() => {
                if (aciklama) {
                  return printer.printText(`Açıklama: ${aciklama}`);
                }
              })
              .then(() => {
                if (garson) {
                  return printer.printText(`Garson: ${garson}`);
                }
              });
          })
          .then(() => printer.cutPaper())
          .then(() => printer.close())
          .then(() => resolve('Yazma işlemi başarılı'))
          .catch((err) => reject(`Yazdırma hatası: ${err}`));
      })
      .catch((err) => {
        reject(`Yazıcıya bağlanırken hata oluştu: ${err}`);
      });
  });
}






ipcMain.handle('termal-yazicidan-yazdir', async (event, printerName, data) => {
  try {
    
    const sonuc = await Yazdir(printerName, data); 
   
    return sonuc;
  } catch (error) {
    console.error('Hata oluştu:', error);
    return error; 
  }
});


function Yazdir(printerName, data) {
  return new Promise((resolve, reject) => {
    let device;

    // 1. Eğer IP formatı ise (örnek: 192.168.1.100)
    const ipRegex = /^(?:\d{1,3}\.){3}\d{1,3}$/;
    if (ipRegex.test(printerName)) {
      device = new escpos.Network(printerName);
    }
    // 2. Eğer UNC paylaşım yolu ise (örnek: \\COMPUTER\Printer)
    else if (printerName.startsWith('\\\\')) {
      // Windows paylaşımlı yazıcı için escpos.Network ile port 9100 kullanabiliriz
      const host = printerName.replace('\\\\', '').split('\\')[0]; // bilgisayar adı
      const share = printerName.split('\\').pop(); // yazıcı paylaşım adı
      device = new escpos.Network(host, 9100); // port 9100 default
    }
    // 3. USB varsayımı
    else {
      try {
        device = new escpos.USB();
      } catch (err) {
        return reject(new Error('USB yazıcı bulunamadı: ' + err.message));
      }
    }

    const options = { encoding: "GB18030" };
    const printer = new escpos.Printer(device, options);

    device.open(function (error) {
      if (error) return reject(error);

      printer
        .font('a')
        .align('ct')
        .style('bu')
        .size(1, 1)
        .text(data || 'Test yazısı')
        .barcode('1234567', 'EAN8')
        .table(["One", "Two", "Three"])
        .tableCustom(
          [
            { text: "Left", align: "LEFT", width: 0.33, style: 'B' },
            { text: "Center", align: "CENTER", width: 0.33 },
            { text: "Right", align: "RIGHT", width: 0.33 }
          ],
          { encoding: 'cp857', size: [1, 1] }
        )
        .qrimage('https://github.com/song940/node-escpos', function (err) {
          if (err) console.error(err);
          this.cut();
          this.close();
          resolve('Yazdırma tamamlandı');
        });
    });
  });
}

function  Yazdirdirek(printerNamea,data){
  const printer = require('printer');

  // Kullanılabilir yazıcıları listele
  const printers = printer.getPrinters();
  console.log(printers);

  // Yazıcıya çıktı gönder
  const printerName = printerNamea; // Yazıcınızın adı
  const textToPrint = 'Merhaba, bu bir test yazdırmasıdır!';

  printer.printDirect({
    data: textToPrint, // Yazdırılacak metin
    printer: printerName, // Yazıcı adı
    type: 'RAW', // Yazıcıya uygun veri formatı (RAW, TEXT, HTML vs.)
    success: function(jobID) {
      console.log('Yazdırma işlemi başarılı! İşlem ID: ' + jobID);
    },
    error: function(err) {
      console.error('Yazdırma hatası: ' + err);
    }
  });

}




