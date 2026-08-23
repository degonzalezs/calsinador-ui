(function(){const e=document.createElement("link").relList;if(e&&e.supports&&e.supports("modulepreload"))return;for(const i of document.querySelectorAll('link[rel="modulepreload"]'))s(i);new MutationObserver(i=>{for(const o of i)if(o.type==="childList")for(const a of o.addedNodes)a.tagName==="LINK"&&a.rel==="modulepreload"&&s(a)}).observe(document,{childList:!0,subtree:!0});function n(i){const o={};return i.integrity&&(o.integrity=i.integrity),i.referrerPolicy&&(o.referrerPolicy=i.referrerPolicy),i.crossOrigin==="use-credentials"?o.credentials="include":i.crossOrigin==="anonymous"?o.credentials="omit":o.credentials="same-origin",o}function s(i){if(i.ep)return;i.ep=!0;const o=n(i);fetch(i.href,o)}})();class ue{constructor(e){this.canvas=e,this.ctx=e.getContext("2d"),this.dpr=window.devicePixelRatio||1,this.timeOffset=0,this.running=!0,this.waveform=null,this.resize(),window.addEventListener("resize",()=>this.resize())}resize(){const e=this.canvas.parentElement.getBoundingClientRect();this.width=e.width,this.height=e.height,this.canvas.width=this.width*this.dpr,this.canvas.height=this.height*this.dpr,this.canvas.style.width=`${this.width}px`,this.canvas.style.height=`${this.height}px`,this.ctx.setTransform(this.dpr,0,0,this.dpr,0,0)}setWaveform(e){this.waveform=e}setRunning(e){this.running=e}drawGrid(){const{ctx:e,width:n,height:s}=this;e.fillStyle="#0a0e14",e.fillRect(0,0,n,s),e.strokeStyle="#1a2332",e.lineWidth=1;const i=40,o=30;for(let a=0;a<=n;a+=i)e.beginPath(),e.moveTo(a,0),e.lineTo(a,s),e.stroke();for(let a=0;a<=s;a+=o)e.beginPath(),e.moveTo(0,a),e.lineTo(n,a),e.stroke();e.strokeStyle="#243044",e.beginPath(),e.moveTo(0,s/2),e.lineTo(n,s/2),e.stroke()}drawChannel(e,n,s,i,o){const{ctx:a,width:c}=this,l=s.length;if(l===0)return;const g=Math.min(l,800),x=Math.floor(this.timeOffset)%l,f=c/g;a.strokeStyle=i,a.lineWidth=2,a.beginPath();let R=e+n-s[x]*n;a.moveTo(0,R);for(let B=1;B<g;B++){const le=(x+B)%l,de=B*f,G=e+n-s[le]*n;a.lineTo(de,G),R=G}a.stroke(),a.fillStyle=i,a.font="600 11px JetBrains Mono, monospace",a.fillText(o,8,e+14)}draw(){if(this.drawGrid(),!this.waveform){this.ctx.fillStyle="#4a5568",this.ctx.font="14px Outfit, sans-serif",this.ctx.fillText("Sin señal — ajuste parámetros",20,this.height/2);return}const e=(this.height-40)/2;this.drawChannel(10,e-10,this.waveform.pin13,"#f59e0b","PIN 13 (PB5)"),this.drawChannel(e+20,e-10,this.waveform.pin12,"#06b6d4","PIN 12 (PB4)");const{ctx:n,width:s,height:i}=this;n.fillStyle="#64748b",n.font="10px JetBrains Mono, monospace",n.fillText(`Periodo: ${this.waveform.periodMicros.toFixed(2)} µs`,s-130,i-8)}tick(e=2){this.running&&this.waveform&&(this.timeOffset+=e),this.draw()}}class pe{constructor(e,n){this.port=null,this.reader=null,this.writer=null,this.onData=e,this.onStatus=n,this.connected=!1}get supported(){return"serial"in navigator}async connect(e=115200){if(!this.supported)return this.onStatus("Web Serial no disponible en este navegador","warn"),!1;try{return this.port=await navigator.serial.requestPort(),await this.port.open({baudRate:e}),this.writer=this.port.writable.getWriter(),this.connected=!0,this.onStatus("Conectado al Arduino","ok"),this.readLoop(),!0}catch(n){return n.name!=="NotFoundError"&&this.onStatus(`Error de conexión: ${n.message}`,"error"),!1}}async disconnect(){if(this.connected=!1,this.reader){try{await this.reader.cancel()}catch{}this.reader=null}if(this.writer){try{this.writer.releaseLock()}catch{}this.writer=null}if(this.port){try{await this.port.close()}catch{}this.port=null}this.onStatus("Desconectado","neutral")}async readLoop(){var e;for(;(e=this.port)!=null&&e.readable&&this.connected;){this.reader=this.port.readable.getReader();try{for(;this.connected;){const{value:n,done:s}=await this.reader.read();if(s)break;const i=new TextDecoder().decode(n);this.onData(i)}}catch(n){this.connected&&this.onStatus(`Lectura: ${n.message}`,"error")}finally{this.reader.releaseLock()}}}async send(e){if(!this.writer||!this.connected)return this.onStatus("No conectado — comando en cola local","warn"),!1;const n=new TextEncoder().encode(`${e}
`);return await this.writer.write(n),!0}buildCommand(e){const n=1e6/(e.finCiclo*62.5/1e3)/1e3,s=(e.inicioPin12-e.finPin13)*62.5/1e3;return`SET F=${n.toFixed(3)} D=${s.toFixed(2)} V=${e.voltaje} P13=${e.finPin13} P12=${e.finPin12-e.inicioPin12} C=${e.finCiclo}`}}function me(t){const e={},n=t.match(/T[=:]?\s*([\d.]+)/i),s=t.match(/V[=:]?\s*([\d.]+)/i);return n&&(e.temperatura=parseFloat(n[1])),s&&(e.voltaje=parseFloat(s[1])),e}const F={daniGonzalez:"192.168.40.6",familiaGonzalez:"192.168.2.12"},fe="http://192.168.2.12",C=3e3;function Y(){try{return new URL(fe).hostname}catch{return F.familiaGonzalez}}const q="calsinador-esp-ip",H="calsinador-esp-env-sync";function A(t){return Math.round(t*255/100)}function Q(t){return Math.max(0,Math.min(100,t/48*100))}function ve(t){return A(Q(t))}function N(t){try{const e=t.trim();localStorage.setItem(q,e),localStorage.setItem(H,e)}catch{}}function X(t){return t.trim().replace(/^https?:\/\//i,"").replace(/\/+$/,"")}function Z(){const t=Y();try{if(localStorage.getItem(H)!==t)return localStorage.setItem(q,t),localStorage.setItem(H,t),t;const n=localStorage.getItem(q);return(n==null?void 0:n.trim())||t}catch{return t}}function v(){const t=Z();return`http://${X(t)}`}function ee(){return X(Z())}async function b(t,e={},n=C){const s=new AbortController,i=setTimeout(()=>s.abort(),n);try{return await fetch(t,{...e,signal:s.signal})}finally{clearTimeout(i)}}async function T(t){try{return await t.json()}catch{return null}}function he(t){return Math.max(0,Math.min(255,Math.round(t)))}const te=2e4,ne=5e4;function D(t){const e=Math.round(t);return e>=te&&e<=ne}async function ge(t=C){const e=v();if(!e)return{success:!1,error:"URL del ESP no configurada"};try{const n=await b(`${e}/api/status`,{method:"GET",headers:{Accept:"application/json"}},t);if(!n.ok)return{success:!1,error:`Error HTTP ${n.status}`};const s=await T(n);return!s||s.status!=="ok"?{success:!1,error:"Respuesta JSON inválida del ESP8266"}:{success:!0,data:s,baseUrl:e}}catch(n){return n.name==="AbortError"?{success:!1,error:"Timeout — el ESP8266 no respondió a tiempo"}:{success:!1,error:"No fue posible comunicarse con el ESP8266"}}}async function ye(t,e,n=C){const s=v();if(!s)return{success:!1,error:"URL del ESP no configurada"};const i=he(t),o=Math.max(0,Math.min(100,Math.round(e)));try{const a=`${s}/api/led?pwm=${i}`;let c=await b(a,{method:"GET",headers:{Accept:"application/json"}},n);if((c.status===404||c.status===405)&&(c=await b(a,{method:"POST",headers:{Accept:"application/json"}},n)),!c.ok)return{success:!1,error:`Error HTTP ${c.status} al enviar PWM — verifique GET/POST /api/led en el ESP`};const l=await T(c);return!l||l.success!==!0?{success:!1,error:"El ESP8266 no confirmó el cambio de PWM"}:{success:!0,data:l,pwm:l.pwm??i,percentage:l.percentage??o,url:a}}catch(a){if(a.name==="AbortError")return{success:!1,error:"Timeout al enviar PWM al ESP8266"};const c=(a==null?void 0:a.message)||String(a);return c.includes("Failed to fetch")||c.includes("NetworkError")?{success:!1,error:`El endpoint GET /api/led no responde. Abra ${v()}/api/led?pwm=128 en el navegador. Si falla, suba el firmware ESP con ese endpoint y CORS.`,cause:c}:{success:!1,error:`Error enviando PWM: ${c}`}}}async function Ee(t=C){const e=v();try{let n=await b(`${e}/api/led?pwm=0`,{method:"GET",headers:{Accept:"application/json"}},t);(n.status===404||n.status===405)&&(n=await b(`${e}/api/led?pwm=0`,{method:"POST",headers:{Accept:"application/json"}},t));const s=await T(n);return n.ok&&(s==null?void 0:s.success)===!0?{success:!0,data:s}:{success:!1,error:`GET /api/led respondió HTTP ${n.status}. El ESP necesita el handler GET /api/led?pwm=`}}catch{return{success:!1,error:"GET /api/led no disponible. Suba al ESP el firmware con GET /api/led?pwm= (archivo arduino/esp8266/CalsinadorEspServer/)"}}}async function be(t,e=C){const n=v();if(!n)return{success:!1,error:"URL del ESP no configurada"};const s=Math.round(t);if(!D(s))return{success:!1,error:`Frecuencia fuera de rango (${te}–${ne} Hz)`,frequency:s};try{const i=`${n}/api/frequency`;let o=await b(i,{method:"POST",headers:{"Content-Type":"application/json",Accept:"application/json"},body:JSON.stringify({frequency:s})},e);if(o.status===404||o.status===405){const l=`${n}/api/frequency?hz=${s}`;o=await b(l,{method:"GET",headers:{Accept:"application/json"}},e)}if(o.status===400){const l=await T(o);return{success:!1,error:(l==null?void 0:l.error)||"Frecuencia rechazada por el ESP8266",frequency:s}}if(!o.ok)return{success:!1,error:`Error HTTP ${o.status} al enviar frecuencia`,frequency:s};const a=await T(o);if(!a||a.success!==!0)return{success:!1,error:"El ESP8266 no confirmó el cambio de frecuencia",frequency:s};const c=a.frequency??s;return{success:!0,data:a,frequency:c,url:i}}catch(i){return i.name==="AbortError"?{success:!1,error:"Timeout al enviar frecuencia al ESP8266",frequency:s}:{success:!1,error:"No fue posible comunicarse con el ESP8266",frequency:s}}}const Pe=150,we=150,d={ip:ee(),connectionStatus:"disconnected",percentage:0,pwm:0,sending:!1},u={selectedHz:null,pendingHz:null,confirmedHz:null,sending:!1};let M=null,W=null,m=()=>{},O=!1;function $(t,e){d.percentage=t,d.pwm=e;const n=document.getElementById("esp-val-percent"),s=document.getElementById("esp-val-pwm"),i=document.getElementById("esp-slider-label"),o=document.getElementById("esp-led-bar"),a=document.getElementById("esp-led-icon"),c=document.getElementById("esp-led-slider");n&&(n.textContent=`${Math.round(t)} %`),s&&(s.textContent=String(Math.round(e))),i&&(i.textContent=`${Math.round(t)} %`),o&&(o.style.width=`${t}%`),c&&Number(c.value)!==Math.round(t)&&(O=!0,c.value=String(Math.round(t)),O=!1),a&&(a.style.opacity=String(.25+t/100*.75),a.style.filter=`brightness(${.6+t/100*.8})`)}function Se(){return`
    <section class="panel esp-panel" id="esp-panel">
      <div class="panel-header">
        Prueba WiFi / LED
        <span class="esp-arch-hint">UI -&gt; ESP-01 -&gt; Mega -&gt; LED</span>
      </div>
      <div class="panel-body">
        <div class="esp-status-row">
          <div class="status-pill" id="esp-status-pill">
            <span class="status-dot" id="esp-status-dot"></span>
            <span id="esp-status-text">Desconectado</span>
          </div>
          <button class="btn btn-sm btn-primary" id="esp-btn-test">Probar conexión</button>
        </div>

        <div class="control-group">
          <div class="control-label">
            <span>IP ESP-01</span>
            <span id="esp-config-url" class="esp-url-hint"></span>
          </div>
          <input type="text" id="esp-ip-input" value="${d.ip}" placeholder="${Y()}" spellcheck="false" />
          <p class="esp-url-hint" style="margin-top:0.35rem;font-size:0.75rem">
            Dani Gonzalez: ${F.daniGonzalez} · Familia: ${F.familiaGonzalez}
          </p>
        </div>

        <div id="esp-message" class="alert alert-info" hidden></div>

        <div class="esp-led-display">
          <div class="esp-led-icon" id="esp-led-icon" aria-hidden="true">💡</div>
          <div class="esp-led-metrics">
            <div class="metric">
              <div class="metric-label">Intensidad</div>
              <div class="metric-value orange" id="esp-val-percent">0 %</div>
            </div>
            <div class="metric">
              <div class="metric-label">PWM</div>
              <div class="metric-value" id="esp-val-pwm">0</div>
            </div>
          </div>
        </div>

        <div class="temp-bar-wrap esp-led-bar-wrap">
          <div class="temp-bar esp-led-bar" id="esp-led-bar"></div>
        </div>

        <div class="control-group">
          <div class="control-label">
            <span>Intensidad LED</span>
            <span id="esp-slider-label">0 %</span>
          </div>
          <input type="range" id="esp-led-slider" min="0" max="100" step="1" value="0" />
        </div>

        <div class="btn-group esp-quick-btns">
          <button class="btn btn-sm" data-esp-pct="0">0 %</button>
          <button class="btn btn-sm" data-esp-pct="25">25 %</button>
          <button class="btn btn-sm" data-esp-pct="50">50 %</button>
          <button class="btn btn-sm" data-esp-pct="75">75 %</button>
          <button class="btn btn-sm" data-esp-pct="100">100 %</button>
        </div>

        <button class="btn btn-block btn-danger" id="esp-btn-off">Apagar LED</button>
      </div>
    </section>
  `}function h(t){d.connectionStatus=t;const e=document.getElementById("esp-status-dot"),n=document.getElementById("esp-status-text");if(!e||!n)return;e.className="status-dot";const s={disconnected:"Desconectado",connecting:"Conectando...",connected:"Conectado",error:"Error"};n.textContent=s[t]||t,t==="connected"?e.classList.add("ok"):t==="connecting"?e.classList.add("live"):t==="error"&&e.classList.add("error")}function y(t,e="info"){const n=document.getElementById("esp-message");if(n){if(!t){n.hidden=!0;return}n.hidden=!1,n.textContent=t,n.className="alert",e==="error"?n.classList.add("alert-error"):e==="ok"?n.classList.add("alert-ok"):n.classList.add("alert-info")}}function se(t){const e=t/100*48,n=document.getElementById("volt-slider");n&&(n.value=String(e));const s=document.getElementById("val-voltage");s&&(s.textContent=`${e.toFixed(1)} V`),window.dispatchEvent(new CustomEvent("calsinador:volt-sync",{detail:{volt:e}}))}async function k(t,e=!1){const n=A(t);if($(t,n),e&&se(t),d.sending)return{success:!1,error:"Envio en progreso"};d.sending=!0;const s=await ye(n,t);if(d.sending=!1,s.success){const i=s.pwm??n,o=s.percentage??t;$(o,i),y(`LED actualizado — PWM ${i}`,"ok"),m(`GET ${s.url??"/api/led"} -> LED:${i}`),d.connectionStatus!=="connected"&&h("connected")}else y(s.error,"error"),m(`ESP error: ${s.error}`),d.connectionStatus==="connected"&&h("error");return s}async function ie(t){const e=Math.round(t);if(u.selectedHz=e,!D(e))return{success:!1,error:"Fuera de rango de laboratorio",frequency:e,skipped:!0};if(u.sending)return u.pendingHz=e,{success:!1,error:"Envio de frecuencia en progreso",frequency:e};u.pendingHz=e,u.sending=!0,m(`Enviando frecuencia: ${e} Hz`);const n=await be(e);if(u.sending=!1,n.success){const s=n.frequency??e;u.confirmedHz=s,u.pendingHz=null,m(`Frecuencia confirmada: ${s} Hz`),d.connectionStatus!=="connected"&&h("connected")}else n.skipped||(m(`ESP frecuencia error: ${n.error}`),d.connectionStatus==="connected"&&h("error"));if(u.pendingHz!=null&&u.pendingHz!==e){const s=u.pendingHz;u.pendingHz=null,ie(s)}return n}function Ie(t){const e=Math.round(t);u.selectedHz=e,D(e)&&(clearTimeout(W),W=setTimeout(()=>{ie(e)},we))}function xe(t,e=!0){$(t,A(t)),e&&se(t),clearTimeout(M),M=setTimeout(()=>{k(t,!1)},Pe)}async function ae(){var s,i;const t=document.getElementById("esp-ip-input"),e=((s=t==null?void 0:t.value)==null?void 0:s.trim())??d.ip;N(e),d.ip=e,h("connecting"),y("Probando conexion con ESP8266...","info"),m(`GET ${v()}/api/status`);const n=await ge();if(n.success){h("connected"),m(`ESP status ok (${((i=n.data)==null?void 0:i.device)??"ESP8266"})`);const o=await Ee();o.success?(y("ESP-01 conectado — endpoint LED listo","ok"),m("GET /api/led?pwm=0 OK")):(y("ESP conectado, pero falta GET /api/led?pwm= en el firmware. Vea instrucciones abajo.","error"),m(`ESP /api/led: ${o.error}`))}else h("error"),y(n.error||"No fue posible comunicarse con el ESP-01","error"),m(`ESP fallo: ${n.error}`);return n}function Te(){var s,i;const t=document.getElementById("esp-ip-input"),e=document.getElementById("esp-led-slider"),n=document.getElementById("esp-config-url");n&&(n.textContent=v()),t==null||t.addEventListener("change",()=>{d.ip=t.value.trim(),N(d.ip),h("disconnected"),y(""),n&&(n.textContent=v()),m(`ESP IP guardada: ${d.ip}`)}),t==null||t.addEventListener("blur",()=>{d.ip=t.value.trim(),N(d.ip),n&&(n.textContent=v())}),(s=document.getElementById("esp-btn-test"))==null||s.addEventListener("click",ae),e==null||e.addEventListener("input",()=>{if(O)return;const o=parseInt(e.value,10);xe(o,!0)}),document.querySelectorAll("[data-esp-pct]").forEach(o=>{o.addEventListener("click",()=>{const a=parseInt(o.dataset.espPct,10);clearTimeout(M),k(a,!0)})}),(i=document.getElementById("esp-btn-off"))==null||i.addEventListener("click",()=>{clearTimeout(M),k(0,!0)}),$(0,0),h("disconnected")}function $e(t){typeof t=="function"&&(m=t);const e=ee();d.ip=e;const n=document.getElementById("esp-ip-input");n&&(n.value=e),Te(),ae()}const oe=62.5,P={finCiclo:500,finPin13:202,inicioPin12:250,finPin12:452,voltaje:24,temperatura:25};function I(t){return t*oe/1e3}function U(t){return Math.round(t*1e3/oe)}function Ce(t){const e=I(t);return e>0?1e6/e:0}function _(t,e){return I(t-e)}function j(t){const e=[];return t.finPin13>=t.inicioPin12&&e.push("Pin 13 debe apagarse antes de iniciar Pin 12"),t.inicioPin12>=t.finPin12&&e.push("Pin 12 debe encenderse antes de apagarse"),t.finPin12>=t.finCiclo&&e.push("El ciclo debe terminar después de Pin 12"),t.finCiclo<10&&e.push("Ciclo demasiado corto"),e}function Be(t,e=3){const{finCiclo:n,finPin13:s,inicioPin12:i,finPin12:o}=t,a=n*e,c=new Array(a).fill(0),l=new Array(a).fill(0);for(let g=0;g<e;g++){const x=g*n;for(let f=0;f<s;f++)c[x+f]=1;for(let f=i;f<o;f++)l[x+f]=1}return{pin13:c,pin12:l,periodMicros:I(n),cycles:e}}function z(t,e=40.5,n=3){const s=1e6/(t*1e3),i=U(s),o=Math.round(i*(e/100)),a=U(n),c=o,l=c+a,g=l+o;return{finCiclo:i,finPin13:c,inicioPin12:l,finPin12:Math.min(g,i-a)}}function V(t){return t>=1?`${t.toFixed(2)} kHz`:`${(t*1e3).toFixed(0)} Hz`}function w(t){return t>=1e3?`${(t/1e3).toFixed(2)} ms`:`${t.toFixed(2)} µs`}const r={params:{...P},running:!1,simulating:!0};let K=null;function Le(t){const{finCiclo:e,finPin13:n,inicioPin12:s,finPin12:i}=t,o=100,a=c=>c/e*o;return`
    <svg viewBox="0 0 ${o} 80" preserveAspectRatio="none">
      <rect x="${a(0)}" y="8" width="${a(n)}" height="14" fill="#f59e0b" opacity="0.9"/>
      <rect x="${a(s)}" y="32" width="${a(i-s)}" height="14" fill="#06b6d4" opacity="0.9"/>
      <line x1="0" y1="58" x2="${o}" y2="58" stroke="#243044" stroke-width="0.5"/>
      <line x1="${a(n)}" y1="4" x2="${a(n)}" y2="54" stroke="#ef4444" stroke-width="0.4" stroke-dasharray="1,1"/>
      <line x1="${a(s)}" y1="4" x2="${a(s)}" y2="54" stroke="#ef4444" stroke-width="0.4" stroke-dasharray="1,1"/>
      <line x1="${a(i)}" y1="4" x2="${a(i)}" y2="54" stroke="#ef4444" stroke-width="0.4" stroke-dasharray="1,1"/>
      <text x="2" y="20" fill="#f59e0b" font-size="4" font-family="monospace">P13</text>
      <text x="2" y="44" fill="#06b6d4" font-size="4" font-family="monospace">P12</text>
    </svg>
    <div class="timing-labels">
      <span>0 µs</span>
      <span>TM: ${w(_(s,n))}</span>
      <span>${w(I(e))}</span>
    </div>
  `}function Me(){const{params:t}=r,e=Ce(t.finCiclo)/1e3,n=_(t.inicioPin12,t.finPin13),s=_(t.finCiclo,t.finPin12),i=I(t.finPin13),o=I(t.finPin12-t.inicioPin12);return{freqKhz:e,dead1:n,dead2:s,on13:i,on12:o}}function p(){const{params:t}=r,e=Me(),n=j(t);document.getElementById("temp-value").textContent=t.temperatura.toFixed(1),document.getElementById("temp-bar").style.width=`${Math.min(100,t.temperatura/500*100)}%`,document.getElementById("metric-freq").textContent=V(e.freqKhz),document.getElementById("metric-dead").textContent=w(e.dead1),document.getElementById("metric-on13").textContent=w(e.on13),document.getElementById("metric-on12").textContent=w(e.on12),document.getElementById("val-freq").textContent=V(e.freqKhz),document.getElementById("val-dead").textContent=w(e.dead1),document.getElementById("val-voltage").textContent=`${t.voltaje.toFixed(1)} V`,document.getElementById("timing-diagram").innerHTML=Le(t);const s=document.getElementById("param-errors");n.length?(s.className="alert alert-error",s.textContent=n.join(" · "),s.hidden=!1):s.hidden=!0;const i=document.getElementById("system-state");i.className=`system-state ${r.running?"running":""}`,document.getElementById("system-status-text").textContent=r.running?"Sistema activo — generando PWM":"Sistema detenido",S.setWaveform(Be(t,4))}function ke(){const t=document.getElementById("freq-slider"),e=document.getElementById("dead-slider"),n=document.getElementById("volt-slider"),s=document.getElementById("duty-slider");t.addEventListener("input",()=>{const i=parseFloat(t.value),o=parseFloat(e.value),a=parseFloat(s.value),c=z(i,a,o);Object.assign(r.params,c),p(),Ie(Math.round(i*1e3))}),e.addEventListener("input",()=>{const i=parseFloat(t.value),o=parseFloat(e.value),a=parseFloat(s.value),c=z(i,a,o);Object.assign(r.params,c),p()}),s.addEventListener("input",()=>{const i=parseFloat(t.value),o=parseFloat(e.value),a=parseFloat(s.value),c=z(i,a,o);Object.assign(r.params,c),p()}),n.addEventListener("input",()=>{r.params.voltaje=parseFloat(n.value),p();const i=Q(r.params.voltaje),o=ve(r.params.voltaje);$(i,o),clearTimeout(K),K=setTimeout(()=>{k(i,!1)},150)}),document.getElementById("fin-ciclo").addEventListener("change",i=>{r.params.finCiclo=parseInt(i.target.value,10)||P.finCiclo,p()}),document.getElementById("fin-pin13").addEventListener("change",i=>{r.params.finPin13=parseInt(i.target.value,10)||P.finPin13,p()}),document.getElementById("inicio-pin12").addEventListener("change",i=>{r.params.inicioPin12=parseInt(i.target.value,10)||P.inicioPin12,p()}),document.getElementById("fin-pin12").addEventListener("change",i=>{r.params.finPin12=parseInt(i.target.value,10)||P.finPin12,p()}),document.getElementById("btn-start").addEventListener("click",()=>{j(r.params).length||(r.running=!0,S.setRunning(!0),E("Sistema iniciado"),p())}),document.getElementById("btn-stop").addEventListener("click",()=>{r.running=!1,S.setRunning(!1),E("Sistema detenido"),p()}),document.getElementById("btn-apply").addEventListener("click",async()=>{if(j(r.params).length)return;const i=L.buildCommand(r.params);E(`→ ${i}`),await L.send(i)}),document.getElementById("btn-connect").addEventListener("click",()=>L.connect()),document.getElementById("btn-disconnect").addEventListener("click",()=>L.disconnect()),document.getElementById("btn-reset").addEventListener("click",()=>{Object.assign(r.params,{...P}),t.value="32",e.value="3",s.value="40.4",n.value="24",re(),p(),E("Parámetros restaurados a valores Arduino")}),document.getElementById("scope-pause").addEventListener("click",i=>{const o=!S.running;S.setRunning(!o),i.target.classList.toggle("active",o),i.target.textContent=o?"▶ Reanudar":"⏸ Pausar"}),document.getElementById("toggle-advanced").addEventListener("click",i=>{const o=document.getElementById("advanced-panel"),a=o.hidden;o.hidden=!a,i.target.textContent=a?"Ocultar avanzado":"Mostrar avanzado"})}function re(){document.getElementById("fin-ciclo").value=r.params.finCiclo,document.getElementById("fin-pin13").value=r.params.finPin13,document.getElementById("inicio-pin12").value=r.params.inicioPin12,document.getElementById("fin-pin12").value=r.params.finPin12}function E(t){const e=document.getElementById("log-output"),n=new Date().toLocaleTimeString("es");e.innerHTML=`<div><span class="log-line time">[${n}]</span> ${t}</div>`+e.innerHTML}function ze(){const t=document.getElementById("log-output");t&&(t.innerHTML="")}function Fe(t,e="neutral"){const n=document.getElementById("conn-dot"),s=document.getElementById("conn-text");s.textContent=t,n.className="status-dot",e==="ok"?n.classList.add("ok"):e==="warn"?n.classList.add("warn"):e==="error"&&n.classList.add("error")}function qe(){if(!r.running)return;const t=180+r.params.voltaje/48*120,e=(Math.random()-.5)*2;r.params.temperatura+=(t-r.params.temperatura)*.02+e,r.params.temperatura=Math.max(25,Math.min(450,r.params.temperatura)),document.getElementById("temp-value").textContent=r.params.temperatura.toFixed(1),document.getElementById("temp-bar").style.width=`${Math.min(100,r.params.temperatura/500*100)}%`}const L=new pe(t=>{E(`← ${t.trim()}`);const e=me(t);e.temperatura!=null&&(r.params.temperatura=e.temperatura,r.simulating=!1),e.voltaje!=null&&(r.params.voltaje=e.voltaje),p()},Fe);document.getElementById("app").innerHTML=`
<div class="app">
  <header class="header">
    <div class="logo">
      <div class="logo-icon">⚡</div>
      <div>
        <h1>Calsinador</h1>
        <span>Panel de control PWM · Arduino Uno · Timer1</span>
      </div>
    </div>
    <div class="header-actions">
      <div class="status-pill">
        <span class="status-dot live" id="conn-dot"></span>
        <span id="conn-text">Modo simulación</span>
      </div>
      <button class="btn btn-sm" id="btn-connect">Conectar Serial</button>
      <button class="btn btn-sm" id="btn-disconnect">Desconectar</button>
    </div>
  </header>

  <main class="main">
    <section class="panel">
      <div class="panel-header">Monitoreo</div>
      <div class="panel-body">
        <div class="temp-display">
          <div>
            <span class="temp-value" id="temp-value">25.0</span>
            <span class="temp-unit">°C</span>
          </div>
          <div class="temp-bar-wrap">
            <div class="temp-bar" id="temp-bar"></div>
          </div>
          <div class="temp-labels">
            <span>0°C</span>
            <span>250°C</span>
            <span>500°C</span>
          </div>
        </div>
        <div class="metrics">
          <div class="metric">
            <div class="metric-label">Frecuencia</div>
            <div class="metric-value" id="metric-freq">32.00 kHz</div>
          </div>
          <div class="metric">
            <div class="metric-label">Tiempo muerto</div>
            <div class="metric-value orange" id="metric-dead">3.00 µs</div>
          </div>
          <div class="metric">
            <div class="metric-label">Pin 13 ON</div>
            <div class="metric-value" id="metric-on13">12.63 µs</div>
          </div>
          <div class="metric">
            <div class="metric-label">Pin 12 ON</div>
            <div class="metric-value" id="metric-on12">12.63 µs</div>
          </div>
        </div>
        <div class="system-state" id="system-state">
          <div class="system-indicator"></div>
          <div class="system-text">
            <strong id="system-status-text">Sistema detenido</strong>
            <span>Pines 12 (PB4) y 13 (PB5)</span>
          </div>
        </div>
      </div>
    </section>

    <section class="panel scope-panel">
      <div class="panel-header">
        Osciloscopio
        <span style="font-weight:400;text-transform:none;letter-spacing:0">Vista en tiempo real</span>
      </div>
      <div class="panel-body">
        <div class="scope-wrap">
          <canvas id="scope-canvas"></canvas>
        </div>
        <div class="scope-toolbar">
          <button class="btn btn-sm" id="scope-pause">⏸ Pausar</button>
          <div class="scope-legend">
            <span class="legend-item"><span class="legend-swatch p13"></span> Pin 13</span>
            <span class="legend-item"><span class="legend-swatch p12"></span> Pin 12</span>
          </div>
        </div>
        <div class="timing-diagram" id="timing-diagram"></div>
      </div>
    </section>

    <section class="panel">
      <div class="panel-header">Control</div>
      <div class="panel-body">
        <div class="control-group">
          <div class="control-label">
            <span>Frecuencia</span>
            <span id="val-freq">32.00 kHz</span>
          </div>
          <input type="range" id="freq-slider" min="1" max="100" step="0.1" value="32" />
        </div>
        <div class="control-group">
          <div class="control-label">
            <span>Tiempo muerto</span>
            <span id="val-dead">3.00 µs</span>
          </div>
          <input type="range" id="dead-slider" min="0.5" max="10" step="0.1" value="3" />
        </div>
        <div class="control-group">
          <div class="control-label">
            <span>Ciclo activo (duty)</span>
            <span id="val-duty">40.4%</span>
          </div>
          <input type="range" id="duty-slider" min="10" max="45" step="0.1" value="40.4" />
        </div>
        <div class="control-group">
          <div class="control-label">
            <span>Voltaje objetivo</span>
            <span id="val-voltage">24.0 V</span>
          </div>
          <input type="range" id="volt-slider" min="0" max="48" step="0.5" value="24" />
        </div>

        <div id="param-errors" hidden></div>

        <div class="btn-group">
          <button class="btn btn-primary" id="btn-start">▶ Iniciar</button>
          <button class="btn btn-danger" id="btn-stop">■ Detener</button>
        </div>
        <button class="btn btn-block" id="btn-apply">Enviar al Arduino</button>
        <button class="btn btn-block" id="btn-reset">Restaurar defaults</button>

        <button class="btn btn-block btn-sm" id="toggle-advanced" style="margin-top:0.75rem">
          Mostrar avanzado
        </button>
        <div id="advanced-panel" hidden style="margin-top:0.75rem">
          <p class="alert alert-info">Contadores Timer1 directos (como en tu sketch)</p>
          <div class="control-row" style="margin-top:0.5rem">
            <div class="control-group">
              <div class="control-label"><span>FIN_CICLO</span></div>
              <input type="number" id="fin-ciclo" value="500" min="50" max="65535" />
            </div>
            <div class="control-group">
              <div class="control-label"><span>FIN_PIN_13</span></div>
              <input type="number" id="fin-pin13" value="202" min="1" />
            </div>
            <div class="control-group">
              <div class="control-label"><span>INICIO_PIN_12</span></div>
              <input type="number" id="inicio-pin12" value="250" min="1" />
            </div>
            <div class="control-group">
              <div class="control-label"><span>FIN_PIN_12</span></div>
              <input type="number" id="fin-pin12" value="452" min="1" />
            </div>
          </div>
        </div>
      </div>
    </section>
  </main>

  <div class="esp-section">
    ${Se()}
  </div>

  <section class="panel log-panel">
    <div class="panel-header">
      Registro
      <button class="btn btn-sm" id="btn-clear-log" type="button">Borrar registro</button>
    </div>
    <div class="panel-body log-output" id="log-output"></div>
  </section>
</div>
`;const S=new ue(document.getElementById("scope-canvas"));ke();re();p();$e(t=>E(`[WiFi] ${t}`));var J;(J=document.getElementById("btn-clear-log"))==null||J.addEventListener("click",ze);window.addEventListener("calsinador:volt-sync",t=>{r.params.voltaje=t.detail.volt});E("Interfaz lista — valores iniciales: 32 kHz, 3 µs dead time");function ce(){S.tick(r.running?3:.5),r.simulating&&qe(),requestAnimationFrame(ce)}ce();document.getElementById("duty-slider").addEventListener("input",t=>{document.getElementById("val-duty").textContent=`${parseFloat(t.target.value).toFixed(1)}%`});
