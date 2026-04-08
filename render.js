const { ipcRenderer  } = require('electron');
const { exec } = require('child_process');
const axios = require('axios');

/**
 * kullanıcı bilgileri,mail ve şifre bilgilerini almak için burayı kullanabilirsin.
 */
//const credentials = await ipcRenderer.invoke('get_credentials');

function runProcess(event) {
  return new Promise((resolve) => {
    const button = event.target; // Tıklanan buton
    const actionDiv = button.closest('.action'); // İlgili action div
    const progress = actionDiv.querySelector('.progress');
    const progressBar = actionDiv.querySelector('.progress-bar');
    const resultElement = actionDiv.querySelector('.result');
    const islem=button.dataset.islem;
    const printerName=button.dataset.printername;
    const deviceid=button.dataset.deviceid;
    actionDiv.style.border ="1px solid #10b981";
    let buttons = document.querySelectorAll('.check-btn');
    
    
    if (!progress || !progressBar || !resultElement) {
      console.error('Gerekli öğeler bulunamadı!');
      resolve(); // Hata durumunda da işlemi tamamla
      return;
    }
    const interval = hrn_ProgressBarStart(button, progress, progressBar); 
    if(islem=="load-printer"){
      resultElement.innerText = printerName+' yazıcısı sisteme yükleniyor';
      hrn_ProgressBarStart(button, progress, progressBar)
      yaziciekle(printerName,resultElement);
      hrn_ProgressBarStop(button, progress, interval);  // Yükleme durduruluyor
      resolve(); // İşlem tamamlandığında çöz
    }else if(islem=="remove-temp"){
      resultElement.innerText = 'Temp klasörünün içeriği siliniyor.';
      ipcRenderer.invoke('remove-temp').then(result => {
        resultElement.innerText = result;  // Sonucu ekranda göster
        hrn_ProgressBarStop(button, progress, interval);  // Yükleme durduruluyor
        resolve();  // Yükleme tamamlandığında çözülür
      }).catch(error => {
        console.error("Hata:", error);
        // Hata durumunda yapılacak işlemler
        resultElement.innerText = error;  // Sonucu ekranda göster
        hrn_ProgressBarStop(button, progress, interval);  // Yükleme durduruluyor
      });
    }else{
      resultElement.innerText = "İşlem adı hatalı";
      hrn_ProgressBarStop(button, progress, interval);
    }       
    
  });
}

function hrn_ProgressBarStart(button, progress, progressBar) {
  button.disabled = true; // Butonu pasif hale getir
  progress.style.display = 'block'; // Progress bar'ı göster

  // Progress bar'ı doldurma simülasyonu
  let width = 0;
  const interval = setInterval(() => {
    if (width >= 100) {
      clearInterval(interval);
    } else {
      width++;
      progressBar.style.width = width + '%';
    }
  }, 30); // 30ms aralıklarla artır

  return interval; // interval'i döndür
}

function hrn_ProgressBarStop(button, progress, interval) {
  clearInterval(interval); // Progress bar animasyonunu durdur
  progress.style.display = 'none'; // Progress bar'ı gizle
  button.disabled = false; // Butonu aktif hale getir
  
  let buttons = document.querySelectorAll('.check-btn');
  // Tüm butonları aktif hale getir
  buttons.forEach(btn => btn.disabled = false);
}


// Tüm istekler için varsayılan başlıkları ayarla
const webServiceUrl='https://app.bgguvenlik.com/webservice/';
axios.defaults.headers.common['security_key'] = 'HARUNKALACMUHAMMEDEMINKALAC';
axios.defaults.headers.common['api_key'] = 'BARISGULSUN';
axios.defaults.headers.post['Content-Type'] = 'application/json';

async function fetchMenus() {
  try {
    let firmaAdiContainer=document.getElementById("firmaAdi");
    const credentials = await ipcRenderer.invoke('get_credentials');
    const icerikObjesi = JSON.parse(credentials.icerik);
    firmaAdiContainer.innerHTML=icerikObjesi.firmaAdi;
    let menuContainer=document.getElementById("menuContainer");
     /**YAZICILAR MENÜSÜ */
     const button = document.createElement('button');
     button.innerText = 'BİLGİSAYARIMDA YÜKLÜ YAZICILARI ADİSYON SİSTEMİNE YÜKLE'; // Menünün adını buradan alabilirsiniz
     button.className="menu";
     button.onclick = () => listPrintersMenu();
     menuContainer.appendChild(button); 
     const button2 = document.createElement('button');
     button2.innerText = 'SİSTEMDE YÜKLÜ YAZICILARI GÖSTER'; // Menünün adını buradan alabilirsiniz
     button2.className="menu";
     button2.onclick = () => yazicilistesi();
     menuContainer.appendChild(button2); 
     const button3 = document.createElement('button');
     button3.innerText = 'Yazdırmayı Beklyen Siparişler'; // Menünün adını buradan alabilirsiniz
     button3.className="menu";
     button3.onclick = () => yazdirilmayibekleyensiparisler();
     menuContainer.appendChild(button3);
    
  } catch (error) {
    console.error('Hata Oluştu.', error);
  }
}

function escapePowerShellString(str) {
  return str.replace(/'/g, "''"); // Tek tırnakları iki katına çıkar
}
          

async function listPrintersMenu() {
  try {
    document.getElementById('container').innerHTML="İşlemler Yükleniyor";
    ipcRenderer.invoke('list-printers').then(result => {     
      if (result) {
        const printers = result.split('\n')
        .filter(Boolean)
        .filter(line => line && ![
          'Fax',
          "OneNote 16'ya G�nder"
        ].some(item => line.includes(item)))
        .map(line => {
          const [name, deviceId] = line.split(/\s{2,}/); // İki veya daha fazla boşlukla ayır
          return { name, deviceId };
        });
        if(printers!==null){
          let x = '';
          let i=0;
          printers.forEach(printer=>{
            if(printer.name && printer.name!="DeviceID" && printer.name!=""){
            const printerName = escapePowerShellString(printer.name);
              x += `
                  <div class="card">
                      <div class="card-header">
                          <h4>${printerName}</h4>
                      </div>
                      
                      <div class="card-info">
                          <p></p>
                      </div>

                      <div class="card-footer">
            
                      <div class="action" data-index="${i}">
                          <div class="buttons">
                            <button id="check-btn" data-islem="load-printer" data-printername="${printerName}" data-deviceid="${printer.deviceId}" class="btn check-btn">${printerName} || ${printer.deviceId} Yazıcısını Sisteme Yükle</button>
                          </div>
                          <div class="resulcontainer">
                              <div class="progress">
                                  <div class="progress-bar"></div>
                              </div>
                              <p class="result"></p>
                          </div>
                      </div>
                  
                      </div>
                      <div class="background">
                          <div class="tiles">
                              <div class="tile tile-1"></div>
                              <div class="tile tile-2"></div>
                              <div class="tile tile-3"></div>
                              <div class="tile tile-4"></div>
                              <div class="tile tile-5"></div>
                              <div class="tile tile-6"></div>
                              <div class="tile tile-7"></div>
                              <div class="tile tile-8"></div>
                              <div class="tile tile-9"></div>
                              <div class="tile tile-10"></div>
                          </div>
                          <div class="line line-1"></div>
                          <div class="line line-2"></div>
                          <div class="line line-3"></div>
                      </div>
                  </div>
              `;
            }
          });
          document.getElementById('container').innerHTML = x; // 'container' ID'sine sahip bir div olmalı
          let buttons = document.querySelectorAll('.check-btn');
          // Tüm "Kontrol Et" butonlarına tıklama olayı ekleyin
          buttons.forEach(button => {
            button.addEventListener('click', runProcess);
          });
        }else{
          document.getElementById('container').innerHTML ="İçerik bulunamadı.";
        }
      }
    });
  } catch (error) {
      console.error('İşlemler alınırken hata oluştu:', error);
  }
}


// Login işlemini başlatan fonksiyon
async function yaziciekle(printerName,resultElement) {
  try {   
      const credentials = await ipcRenderer.invoke('get_credentials'); 
      const mail=credentials.mail;
      const sifre=credentials.sifre;
      axios.defaults.headers.common['mail'] = mail;  
      axios.defaults.headers.common['sifre'] = sifre; 
      axios.defaults.headers.common['yazici'] = printerName;
      
      const response = await axios.post('https://app.bgguvenlik.com/webservice/yaziciekle');
      
      if (response.data.sonuc.kod == "0") {
          resultElement.innerHTML = response.data.sonuc.mesaj;          
      } else {
          resultElement.innerHTML = response.data.sonuc.mesaj;
      }
  } catch (error) {
    resultElement.innerHTML=" Beklenmedik bir hata oluştu.";
    console.error('İşlemler alınırken hata oluştu:', error);
  }
}

// Login işlemini başlatan fonksiyon
async function yazicilistesi() {
  try {   
      document.getElementById('container').innerHTML="Sistemde yüklü yazıcıların listesi çekiliyor.";
      const credentials = await ipcRenderer.invoke('get_credentials'); 
      const mail=credentials.mail;
      const sifre=credentials.sifre;
      axios.defaults.headers.common['mail'] = mail;  
      axios.defaults.headers.common['sifre'] = sifre; 
      
      const response = await axios.post('https://app.bgguvenlik.com/webservice/yazicilistesi');
      
      if (response.data.sonuc.kod == "0") {
        let x='<h3>Sistemde Yüklü Yazıcılar</h3>';
        let printers=response.data.sonuc.icerik;
        printers.forEach(printer=>{
          if(printer.yaziciadi && printer.yaziciadi!="DeviceID" && printer.yaziciadi!=""){
          const printerName = escapePowerShellString(printer.yaziciadi);
            x += `
                <div class="card">
                    <div class="card-header">
                        <h4>${printerName}</h4>
                    </div>
                    
                    <div class="card-info">
                        <p></p>
                    </div>

                    <div class="card-footer">
                    </div>
                    <div class="background">
                        <div class="tiles">
                            <div class="tile tile-1"></div>
                            <div class="tile tile-2"></div>
                            <div class="tile tile-3"></div>
                            <div class="tile tile-4"></div>
                            <div class="tile tile-5"></div>
                            <div class="tile tile-6"></div>
                            <div class="tile tile-7"></div>
                            <div class="tile tile-8"></div>
                            <div class="tile tile-9"></div>
                            <div class="tile tile-10"></div>
                        </div>
                        <div class="line line-1"></div>
                        <div class="line line-2"></div>
                        <div class="line line-3"></div>
                    </div>
                </div>
            `;
          }
        });
        document.getElementById('container').innerHTML = x;        
      } else {
        document.getElementById('container').innerHTML = response.data.sonuc.mesaj;
      }
  } catch (error) {
    document.getElementById('container').innerHTML=" Beklenmedik bir hata oluştu.";
    console.error('İşlemler alınırken hata oluştu:', error);
  }
}

async function yazdirilmayibekleyensiparisler() {
  try {
    const credentials = await ipcRenderer.invoke('get_credentials'); 
    const mail=credentials.mail;
    const sifre=credentials.sifre;
    axios.defaults.headers.common['mail'] = mail;  
    axios.defaults.headers.common['sifre'] = sifre; 

    const response = await axios.post('https://app.bgguvenlik.com/webservice/yazdirilmayibekleyensiparisler');
    if(!response.data.sonuc){
      document.getElementById('container').innerHTML = "İçerik bulunamadı.";
      console.log(response);
      return;
    }
    if (response.data.sonuc.kod == "0" && response.data.sonuc.icerik != "") {
      yazdir(response.data.sonuc.icerik);
    }else{
      console.log(response);
      document.getElementById('container').innerHTML = response.data.sonuc.mesaj;
    }
  } catch (error) {
    console.log("Beklenmedik hata oluştu.");
  }
}
async function yazdir(data) {
  ipcRenderer.invoke('termal-yazicidan-yazdir',data.header.printername,data).then(result => {
   console.log(result);
  }).catch(error => {
    console.error("Hata:", error);
  });
}
window.onload = () => {
  fetchMenus();
};
