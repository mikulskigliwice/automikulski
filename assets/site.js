'use strict';
    // Progressive navigation: links remain available without JavaScript.
    const menu=document.querySelector('.menu-button');
    const nav=document.getElementById('main-nav');
    const narrow=window.matchMedia('(max-width: 1000px)');
    menu.hidden=false;
    function closeMenu(){nav.hidden=narrow.matches;menu.setAttribute('aria-expanded',String(!nav.hidden));}
    closeMenu();
    narrow.addEventListener('change',closeMenu);
    menu.addEventListener('click',()=>{nav.hidden=!nav.hidden;menu.setAttribute('aria-expanded',String(!nav.hidden));});
    // Keep focus order native: toggle, menu links, phone. Close on focus leaving the menu.
    const closeOutside=event=>{
      if(narrow.matches&&!nav.hidden&&!nav.contains(event.target)&&!menu.contains(event.target))closeMenu();
    };
    document.addEventListener('focusin',closeOutside);
    document.addEventListener('pointerdown',closeOutside);
    nav.addEventListener('click',event=>{if(event.target.closest('a')&&narrow.matches)closeMenu();});
    document.addEventListener('keydown',event=>{if(event.key==='Escape'&&narrow.matches&&!nav.hidden){closeMenu();menu.focus();}});
    document.getElementById('year').textContent=new Date().getFullYear();
    // Compose only on the explicit click. Analytics and HTML links never get the
    // body, even if a customer edits it while the preview is open.
    const preview=document.getElementById('message-preview');
    const bodyField=document.getElementById('message-text');
    const draftStatus=document.getElementById('form-status');
    for(const [id,prefix] of [
      ['sendSMS','sms:+48517936676?body='],
      ['sendMail','mailto:automikulski@gmail.com?subject='+encodeURIComponent('Zgłoszenie auta — Auto Mikulski')+'&body=']
    ]){
      const link=document.getElementById(id);
      link.addEventListener('click',event=>{
        event.preventDefault();
        const text=bodyField.value.trim();
        if(preview.hidden){event.stopPropagation();return;}
        if(!text){
          event.stopPropagation();
          draftStatus.textContent='Wpisz treść wiadomości lub przygotuj ją ponownie.';
          bodyField.focus();return;
        }
        const body=id==='sendMail'?text.replace(/\r?\n/g,'\r\n'):text;
        const url=prefix+encodeURIComponent(body.toWellFormed?.()??body);
        if(url.length>1900){
          event.stopPropagation();
          bodyField.focus();bodyField.select();
          draftStatus.textContent='Tekst jest za długi dla linku. Skopiuj go i wklej do SMS-a lub e-maila. Dane kontaktowe znajdziesz poniżej.';
          return;
        }
        window.location.assign(url);
      });
    }
    const extraFields=document.getElementById('vehicle-extra');
    document.getElementById('leadForm').addEventListener('invalid',event=>{
      if(extraFields.contains(event.target))extraFields.open=true;
    },true);
    if(window.AutoMikulskiValuation){
      let viaBanner=false;
      document.addEventListener('am:banner-view',()=>trackEvent('banner_view'));
      document.addEventListener('click',event=>{
        if(!document.getElementById('offer')?.contains?.(event.target))return;
        const link=event.target.closest('a[href]');
        if(!link)return;
        if(link.getAttribute('href')==='#wycena'){
          viaBanner=consent==='granted';
          trackEvent('banner_valuation_click');
        }else trackEvent('banner_whatsapp_click');
      });
      window.AutoMikulskiValuation.init({trackEvent(name,params){
        trackEvent(name,params);
        if(name==='valuation_received'&&viaBanner){
          viaBanner=false;
          trackEvent('banner_valuation_received');
        }
      }});
    }else{
    // Build a local draft if the valuation module is missing. This page has no form submission endpoint.
    const form=document.getElementById('leadForm');
    const phone=document.getElementById('phone');
    const city=document.getElementById('city');
    const car=document.getElementById('car');
    const condition=document.getElementById('condition');
    const message=document.getElementById('message-text');
    const status=document.getElementById('form-status');
    let lastPreparedDraft='';
    function invalidateDraft(event){
      if(event.target===message||document.getElementById('message-preview').hidden)return;
      document.getElementById('message-preview').hidden=true;message.value='';
      status.textContent='Dane samochodu zostały zmienione. Przygotuj wiadomość ponownie, aby zawierała aktualne informacje.';
    }
    form.addEventListener('input',invalidateDraft);
    form.addEventListener('change',invalidateDraft);
    function validatePhone(){const value=phone.value.trim();const digits=value.replace(/\D/g,'');phone.setCustomValidity(digits.length>=7&&digits.length<=15&&/^[+\d\s().-]+$/.test(value)?'':'Podaj poprawny numer telefonu, np. 500 600 700.');}
    phone.addEventListener('input',validatePhone);
    form.addEventListener('submit',event=>{
      event.preventDefault();
      if(document.getElementById('website')?.value.trim()){status.textContent='Nie można przygotować tego zgłoszenia. Zadzwoń: 517 936 676.';return;}
      validatePhone();if(!form.reportValidity())return;
      const brand=document.getElementById('brand'),year=document.getElementById('yearOfCar')?.value.trim()||'';
      if(!city.value.trim()||!brand?.value.trim()||!car.value.trim()){status.textContent='Podaj miasto odbioru, markę i model auta.';(!city.value.trim()?city:!brand?.value.trim()?brand:car)?.focus();return;}
      if(year&&(!/^\d{4}$/.test(year)||Number(year)<1886||Number(year)>new Date().getFullYear()+1)){status.textContent='Sprawdź rok produkcji lub pozostaw to pole puste.';extraFields.open=true;document.getElementById('yearOfCar').focus();return;}
      const service=document.getElementById('serviceRequest')?.value||'skup';
      if(!['skup','demontaz'].includes(service)){status.textContent='Wybierz skup auta lub organizację przekazania do stacji.';return;}
      const contact=document.getElementById('contactName')?.value.trim();
      message.value=[
        service==='demontaz'?'Proszę o przekazanie auta do uprawnionej stacji demontażu.':'Proszę o wycenę auta.',
        [brand.value.trim(),car.value.trim(),year].filter(Boolean).join(' ')+', '+city.value.trim()+'.',
        document.getElementById('carState')?.value,condition.value.trim(),
        document.getElementById('lead-source')?.value?'Źródło: '+document.getElementById('lead-source').value:'',
        'Kontakt: '+[contact,phone.value.trim()].filter(Boolean).join(', ')
      ].filter(Boolean).join('\n');
      preview.hidden=false;
      status.textContent='Wiadomość jest gotowa, ale jeszcze niewysłana. Wybierz SMS lub e-mail.';
      if(message.value!==lastPreparedDraft){trackEvent('valuation_draft');lastPreparedDraft=message.value;}
      preview.focus();
    });
    document.getElementById('copy-message').addEventListener('click',async()=>{
      try{await navigator.clipboard.writeText(message.value);status.textContent='Skopiowano. Wklej tekst do e-maila lub SMS-a i wyślij wiadomość.';}
      catch{message.focus();message.select();status.textContent='Zaznaczono tekst. Skopiuj go ręcznie, wklej do wiadomości i wyślij.';}
    });
    form.hidden=false;
    }
    document.getElementById('valuation-intro').hidden=false;
    // Preserve the existing GA property, opt-in only; never send form values.
    const gaId='G-2TNQWT3SF9';
    const consentKey='automikulski-analytics-v1';
    const choice=document.getElementById('analytics-choice');
    const privacy=document.getElementById('privacy-toggle');
    let consent=null,gaLoaded=false;
    function trackEvent(eventName,parameters={}){
      if(consent!=='granted'||!gaLoaded||typeof window.gtag!=='function')return;
      window.gtag('event',eventName,{page_type:document.body.dataset.pageType||'page',page_city:document.body.dataset.pageCity||'slask',...parameters});
    }
    document.addEventListener('click',event=>{
      const link=event.target.closest('a[href]');if(!link)return;
      const href=link.getAttribute('href')||'';
      const eventName=href.startsWith('tel:')?'phone_click':href.startsWith('sms:')?'sms_click':href.startsWith('mailto:')?'email_click':href.startsWith('https://wa.me/48517936676?')?'whatsapp_click':null;
      if(!eventName)return;
      const section=link.closest('section[id]');
      const location=section?section.id:link.closest('header')?'header':link.closest('footer')?'footer':link.closest('.mobile-actions')?'mobile_bar':'content';
      trackEvent(eventName,{link_location:location,transport_type:'beacon'});
    });
    try{consent=localStorage.getItem(consentKey);}catch{}
    // Set all four Consent Mode v2 signals locally before loading the tag.
    const production=['automikulski.pl','www.automikulski.pl'].includes(location.hostname);
    if(production){
      window.dataLayer=window.dataLayer||[];
      window.gtag=function(){window.dataLayer.push(arguments);};
      window.gtag('consent','default',{analytics_storage:'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
      window.gtag('set','ads_data_redaction',true);
    }
    function enableAnalytics(){
      if(!production)return;
      window['ga-disable-'+gaId]=false;
      window.gtag('consent','update',{analytics_storage:'granted'});
      if(gaLoaded)return;
      gaLoaded=true;
      window.gtag('js',new Date());
      window.gtag('config',gaId,{page_location:location.origin+location.pathname,allow_google_signals:false,allow_ad_personalization_signals:false});
      const script=document.createElement('script');script.async=true;script.src='https://www.googletagmanager.com/gtag/js?id='+gaId;document.head.appendChild(script);
    }
    if(document.body.append)document.body.append(choice);
    privacy.hidden=false;
    if(consent==='granted')enableAnalytics();else if(consent!=='denied')choice.hidden=false;
    privacy.addEventListener('click',()=>{choice.hidden=false;document.getElementById('analytics-reject').focus();});
    document.getElementById('analytics-accept').addEventListener('click',()=>{consent='granted';try{localStorage.setItem(consentKey,'granted');}catch{}choice.hidden=true;enableAnalytics();});
    document.getElementById('analytics-reject').addEventListener('click',()=>{
      consent='denied';
      try{localStorage.setItem(consentKey,'denied');}catch{}
      window['ga-disable-'+gaId]=true;
      if(window.gtag)window.gtag('consent','update',{analytics_storage:'denied'});
      // Expire first-party GA cookies at applicable host/domain scopes.
      document.cookie.split(';').forEach(entry=>{
        const name=entry.split('=')[0].trim();if(!/^_ga(?:_|$)/.test(name))return;
        const expire=name+'=; Max-Age=0; path=/';document.cookie=expire;
        const host=location.hostname;document.cookie=expire+'; domain='+host;
        if(host==='automikulski.pl'||host.endsWith('.automikulski.pl'))document.cookie=expire+'; domain=.automikulski.pl';
      });
      choice.hidden=true;
    });
