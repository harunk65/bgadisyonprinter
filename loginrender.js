const { ipcRenderer } = require('electron');
const { exec } = require('child_process');
const axios = require('axios');
const { Console } = require('console');



function runProcess(event) {
  return new Promise((resolve) => {
    let resultElement=document.getElementById('message');
    const button = event.target; // Tıklanan buton
    const islem=button.dataset.islem;
    
    hrn_ProgressBarStart(); 
    if(islem=="login"){
      let mail=document.getElementsByName('email')[0].value;
      let sifre=document.getElementsByName('pswd')[0].value;
        oturumAc(mail,sifre);
        resolve(); // İşlem tamamlandığında çöz
    }else{
        resultElement.innerText = "İşlem adı hatalı";
        hrn_ProgressBarStop();
    } 
  });
}

function hrn_ProgressBarStart() {  
    let buttons = document.querySelectorAll('.loginbtn');
    buttons.forEach(btn => btn.disabled = true);
    let loaders=document.querySelectorAll('.loader');
    loaders.forEach(loader => loader.style.display = 'block');
}

function hrn_ProgressBarStop() {
    let buttons = document.querySelectorAll('.loginbtn');
    buttons.forEach(btn => btn.disabled = false);
    let loaders=document.querySelectorAll('.loader');
    loaders.forEach(loader => loader.style.display = 'none');
}





function loginSend() {
  try {
    // Uygulama başladığında, formda kullanıcı adı ve şifreyi göstermek
    document.getElementById('email').value = localStorage.getItem('mail');
    document.getElementById('sifre').value = localStorage.getItem('sifre');
    //butonu seç
    let button = document.getElementById('loginbtn');
   
    // butona tıklama olayı ekleyin
    button.addEventListener('click', runProcess);
  } catch (error) {
      console.error('Hata Oluştu:', error);
  }
}
// Tüm istekler için varsayılan başlıkları ayarla
const webServiceUrl='https://app.bgguvenlik.com/';
axios.defaults.headers.common['security_key'] = 'HARUNKALACMUHAMMEDEMINKALAC';
axios.defaults.headers.common['api_key'] = 'BARISGULSUN';
axios.defaults.headers.post['Content-Type'] = 'application/json';
// Login işlemini başlatan fonksiyon
async function oturumAc(mail, sifre) {
  try {    
      axios.defaults.headers.common['mail'] = mail;  
      axios.defaults.headers.common['sifre'] = sifre;
      hrn_ProgressBarStart();
      document.getElementById('message').innerHTML = "Oturum açılıyor";
      
      const response = await axios.post('https://app.bgguvenlik.com/webservice/oturumac');
      
      if (response.data.sonuc.kod == "0") {
          document.getElementById('message').innerHTML = response.data.sonuc.mesaj;
          let icerik=response.data.sonuc.icerik;
          // Oturum açma başarılıysa, mail ve şifreyi ipcRenderer ile main process'e gönder
          ipcRenderer.send('save_credentials', { mail, sifre ,icerik});
          // Kullanıcı adı ve şifreyi localStorage'a kaydet
          localStorage.setItem('mail', mail);
          localStorage.setItem('sifre', sifre);
          // Oturum açma başarılıysa 'pages.html' sayfasına geç
          ipcRenderer.invoke('load_html');  // Burada artık resolve gerekmez.
      } else {
          document.getElementById('message').innerHTML = response.data.sonuc.mesaj;
      }
      hrn_ProgressBarStop();
  } catch (error) {
      console.error('İşlemler alınırken hata oluştu:', error);
      hrn_ProgressBarStop();
  }
}

window.onload = () => {
    loginSend();
};
