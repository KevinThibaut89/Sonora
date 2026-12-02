/**
 * @license
 * Copyright 2019 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */const Ie=globalThis,yt=Ie.ShadowRoot&&(Ie.ShadyCSS===void 0||Ie.ShadyCSS.nativeShadow)&&"adoptedStyleSheets"in Document.prototype&&"replace"in CSSStyleSheet.prototype,bt=Symbol(),Ht=new WeakMap;let is=class{constructor(e,s,i){if(this._$cssResult$=!0,i!==bt)throw Error("CSSResult is not constructable. Use `unsafeCSS` or `css` instead.");this.cssText=e,this.t=s}get styleSheet(){let e=this.o;const s=this.t;if(yt&&e===void 0){const i=s!==void 0&&s.length===1;i&&(e=Ht.get(s)),e===void 0&&((this.o=e=new CSSStyleSheet).replaceSync(this.cssText),i&&Ht.set(s,e))}return e}toString(){return this.cssText}};const Ms=t=>new is(typeof t=="string"?t:t+"",void 0,bt),w=(t,...e)=>{const s=t.length===1?t[0]:e.reduce((i,r,o)=>i+(a=>{if(a._$cssResult$===!0)return a.cssText;if(typeof a=="number")return a;throw Error("Value passed to 'css' function must be a 'css' function result: "+a+". Use 'unsafeCSS' to pass non-literal values, but take care to ensure page security.")})(r)+t[o+1],t[0]);return new is(s,t,bt)},Ss=(t,e)=>{if(yt)t.adoptedStyleSheets=e.map(s=>s instanceof CSSStyleSheet?s:s.styleSheet);else for(const s of e){const i=document.createElement("style"),r=Ie.litNonce;r!==void 0&&i.setAttribute("nonce",r),i.textContent=s.cssText,t.appendChild(i)}},Et=yt?t=>t:t=>t instanceof CSSStyleSheet?(e=>{let s="";for(const i of e.cssRules)s+=i.cssText;return Ms(s)})(t):t;/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */const{is:Hs,defineProperty:Es,getOwnPropertyDescriptor:Vs,getOwnPropertyNames:Ts,getOwnPropertySymbols:Is,getPrototypeOf:Os}=Object,Be=globalThis,Vt=Be.trustedTypes,Rs=Vt?Vt.emptyScript:"",Ds=Be.reactiveElementPolyfillSupport,we=(t,e)=>t,Re={toAttribute(t,e){switch(e){case Boolean:t=t?Rs:null;break;case Object:case Array:t=t==null?t:JSON.stringify(t)}return t},fromAttribute(t,e){let s=t;switch(e){case Boolean:s=t!==null;break;case Number:s=t===null?null:Number(t);break;case Object:case Array:try{s=JSON.parse(t)}catch{s=null}}return s}},$t=(t,e)=>!Hs(t,e),Tt={attribute:!0,type:String,converter:Re,reflect:!1,useDefault:!1,hasChanged:$t};Symbol.metadata??=Symbol("metadata"),Be.litPropertyMetadata??=new WeakMap;let ie=class extends HTMLElement{static addInitializer(e){this._$Ei(),(this.l??=[]).push(e)}static get observedAttributes(){return this.finalize(),this._$Eh&&[...this._$Eh.keys()]}static createProperty(e,s=Tt){if(s.state&&(s.attribute=!1),this._$Ei(),this.prototype.hasOwnProperty(e)&&((s=Object.create(s)).wrapped=!0),this.elementProperties.set(e,s),!s.noAccessor){const i=Symbol(),r=this.getPropertyDescriptor(e,i,s);r!==void 0&&Es(this.prototype,e,r)}}static getPropertyDescriptor(e,s,i){const{get:r,set:o}=Vs(this.prototype,e)??{get(){return this[s]},set(a){this[s]=a}};return{get:r,set(a){const l=r?.call(this);o?.call(this,a),this.requestUpdate(e,l,i)},configurable:!0,enumerable:!0}}static getPropertyOptions(e){return this.elementProperties.get(e)??Tt}static _$Ei(){if(this.hasOwnProperty(we("elementProperties")))return;const e=Os(this);e.finalize(),e.l!==void 0&&(this.l=[...e.l]),this.elementProperties=new Map(e.elementProperties)}static finalize(){if(this.hasOwnProperty(we("finalized")))return;if(this.finalized=!0,this._$Ei(),this.hasOwnProperty(we("properties"))){const s=this.properties,i=[...Ts(s),...Is(s)];for(const r of i)this.createProperty(r,s[r])}const e=this[Symbol.metadata];if(e!==null){const s=litPropertyMetadata.get(e);if(s!==void 0)for(const[i,r]of s)this.elementProperties.set(i,r)}this._$Eh=new Map;for(const[s,i]of this.elementProperties){const r=this._$Eu(s,i);r!==void 0&&this._$Eh.set(r,s)}this.elementStyles=this.finalizeStyles(this.styles)}static finalizeStyles(e){const s=[];if(Array.isArray(e)){const i=new Set(e.flat(1/0).reverse());for(const r of i)s.unshift(Et(r))}else e!==void 0&&s.push(Et(e));return s}static _$Eu(e,s){const i=s.attribute;return i===!1?void 0:typeof i=="string"?i:typeof e=="string"?e.toLowerCase():void 0}constructor(){super(),this._$Ep=void 0,this.isUpdatePending=!1,this.hasUpdated=!1,this._$Em=null,this._$Ev()}_$Ev(){this._$ES=new Promise(e=>this.enableUpdating=e),this._$AL=new Map,this._$E_(),this.requestUpdate(),this.constructor.l?.forEach(e=>e(this))}addController(e){(this._$EO??=new Set).add(e),this.renderRoot!==void 0&&this.isConnected&&e.hostConnected?.()}removeController(e){this._$EO?.delete(e)}_$E_(){const e=new Map,s=this.constructor.elementProperties;for(const i of s.keys())this.hasOwnProperty(i)&&(e.set(i,this[i]),delete this[i]);e.size>0&&(this._$Ep=e)}createRenderRoot(){const e=this.shadowRoot??this.attachShadow(this.constructor.shadowRootOptions);return Ss(e,this.constructor.elementStyles),e}connectedCallback(){this.renderRoot??=this.createRenderRoot(),this.enableUpdating(!0),this._$EO?.forEach(e=>e.hostConnected?.())}enableUpdating(e){}disconnectedCallback(){this._$EO?.forEach(e=>e.hostDisconnected?.())}attributeChangedCallback(e,s,i){this._$AK(e,i)}_$ET(e,s){const i=this.constructor.elementProperties.get(e),r=this.constructor._$Eu(e,i);if(r!==void 0&&i.reflect===!0){const o=(i.converter?.toAttribute!==void 0?i.converter:Re).toAttribute(s,i.type);this._$Em=e,o==null?this.removeAttribute(r):this.setAttribute(r,o),this._$Em=null}}_$AK(e,s){const i=this.constructor,r=i._$Eh.get(e);if(r!==void 0&&this._$Em!==r){const o=i.getPropertyOptions(r),a=typeof o.converter=="function"?{fromAttribute:o.converter}:o.converter?.fromAttribute!==void 0?o.converter:Re;this._$Em=r;const l=a.fromAttribute(s,o.type);this[r]=l??this._$Ej?.get(r)??l,this._$Em=null}}requestUpdate(e,s,i,r=!1,o){if(e!==void 0){const a=this.constructor;if(r===!1&&(o=this[e]),i??=a.getPropertyOptions(e),!((i.hasChanged??$t)(o,s)||i.useDefault&&i.reflect&&o===this._$Ej?.get(e)&&!this.hasAttribute(a._$Eu(e,i))))return;this.C(e,s,i)}this.isUpdatePending===!1&&(this._$ES=this._$EP())}C(e,s,{useDefault:i,reflect:r,wrapped:o},a){i&&!(this._$Ej??=new Map).has(e)&&(this._$Ej.set(e,a??s??this[e]),o!==!0||a!==void 0)||(this._$AL.has(e)||(this.hasUpdated||i||(s=void 0),this._$AL.set(e,s)),r===!0&&this._$Em!==e&&(this._$Eq??=new Set).add(e))}async _$EP(){this.isUpdatePending=!0;try{await this._$ES}catch(s){Promise.reject(s)}const e=this.scheduleUpdate();return e!=null&&await e,!this.isUpdatePending}scheduleUpdate(){return this.performUpdate()}performUpdate(){if(!this.isUpdatePending)return;if(!this.hasUpdated){if(this.renderRoot??=this.createRenderRoot(),this._$Ep){for(const[r,o]of this._$Ep)this[r]=o;this._$Ep=void 0}const i=this.constructor.elementProperties;if(i.size>0)for(const[r,o]of i){const{wrapped:a}=o,l=this[r];a!==!0||this._$AL.has(r)||l===void 0||this.C(r,void 0,o,l)}}let e=!1;const s=this._$AL;try{e=this.shouldUpdate(s),e?(this.willUpdate(s),this._$EO?.forEach(i=>i.hostUpdate?.()),this.update(s)):this._$EM()}catch(i){throw e=!1,this._$EM(),i}e&&this._$AE(s)}willUpdate(e){}_$AE(e){this._$EO?.forEach(s=>s.hostUpdated?.()),this.hasUpdated||(this.hasUpdated=!0,this.firstUpdated(e)),this.updated(e)}_$EM(){this._$AL=new Map,this.isUpdatePending=!1}get updateComplete(){return this.getUpdateComplete()}getUpdateComplete(){return this._$ES}shouldUpdate(e){return!0}update(e){this._$Eq&&=this._$Eq.forEach(s=>this._$ET(s,this[s])),this._$EM()}updated(e){}firstUpdated(e){}};ie.elementStyles=[],ie.shadowRootOptions={mode:"open"},ie[we("elementProperties")]=new Map,ie[we("finalized")]=new Map,Ds?.({ReactiveElement:ie}),(Be.reactiveElementVersions??=[]).push("2.1.2");/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */const xt=globalThis,It=t=>t,De=xt.trustedTypes,Ot=De?De.createPolicy("lit-html",{createHTML:t=>t}):void 0,rs="$lit$",U=`lit$${Math.random().toFixed(9).slice(2)}$`,os="?"+U,Ns=`<${os}>`,Y=document,Ce=()=>Y.createComment(""),Pe=t=>t===null||typeof t!="object"&&typeof t!="function",wt=Array.isArray,qs=t=>wt(t)||typeof t?.[Symbol.iterator]=="function",it=`[ 	
\f\r]`,be=/<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g,Rt=/-->/g,Dt=/>/g,G=RegExp(`>|${it}(?:([^\\s"'>=/]+)(${it}*=${it}*(?:[^ 	
\f\r"'\`<>=]|("|')|))|$)`,"g"),Nt=/'/g,qt=/"/g,as=/^(?:script|style|textarea|title)$/i,ns=t=>(e,...s)=>({_$litType$:t,strings:e,values:s}),n=ns(1),zs=ns(2),X=Symbol.for("lit-noChange"),d=Symbol.for("lit-nothing"),zt=new WeakMap,W=Y.createTreeWalker(Y,129);function ls(t,e){if(!wt(t)||!t.hasOwnProperty("raw"))throw Error("invalid template strings array");return Ot!==void 0?Ot.createHTML(e):e}const Us=(t,e)=>{const s=t.length-1,i=[];let r,o=e===2?"<svg>":e===3?"<math>":"",a=be;for(let l=0;l<s;l++){const c=t[l];let u,m,g=-1,v=0;for(;v<c.length&&(a.lastIndex=v,m=a.exec(c),m!==null);)v=a.lastIndex,a===be?m[1]==="!--"?a=Rt:m[1]!==void 0?a=Dt:m[2]!==void 0?(as.test(m[2])&&(r=RegExp("</"+m[2],"g")),a=G):m[3]!==void 0&&(a=G):a===G?m[0]===">"?(a=r??be,g=-1):m[1]===void 0?g=-2:(g=a.lastIndex-m[2].length,u=m[1],a=m[3]===void 0?G:m[3]==='"'?qt:Nt):a===qt||a===Nt?a=G:a===Rt||a===Dt?a=be:(a=G,r=void 0);const b=a===G&&t[l+1].startsWith("/>")?" ":"";o+=a===be?c+Ns:g>=0?(i.push(u),c.slice(0,g)+rs+c.slice(g)+U+b):c+U+(g===-2?l:b)}return[ls(t,o+(t[s]||"<?>")+(e===2?"</svg>":e===3?"</math>":"")),i]};class Ae{constructor({strings:e,_$litType$:s},i){let r;this.parts=[];let o=0,a=0;const l=e.length-1,c=this.parts,[u,m]=Us(e,s);if(this.el=Ae.createElement(u,i),W.currentNode=this.el.content,s===2||s===3){const g=this.el.content.firstChild;g.replaceWith(...g.childNodes)}for(;(r=W.nextNode())!==null&&c.length<l;){if(r.nodeType===1){if(r.hasAttributes())for(const g of r.getAttributeNames())if(g.endsWith(rs)){const v=m[a++],b=r.getAttribute(g).split(U),$=/([.?@])?(.*)/.exec(v);c.push({type:1,index:o,name:$[2],strings:b,ctor:$[1]==="."?js:$[1]==="?"?Bs:$[1]==="@"?Gs:Ge}),r.removeAttribute(g)}else g.startsWith(U)&&(c.push({type:6,index:o}),r.removeAttribute(g));if(as.test(r.tagName)){const g=r.textContent.split(U),v=g.length-1;if(v>0){r.textContent=De?De.emptyScript:"";for(let b=0;b<v;b++)r.append(g[b],Ce()),W.nextNode(),c.push({type:2,index:++o});r.append(g[v],Ce())}}}else if(r.nodeType===8)if(r.data===os)c.push({type:2,index:o});else{let g=-1;for(;(g=r.data.indexOf(U,g+1))!==-1;)c.push({type:7,index:o}),g+=U.length-1}o++}}static createElement(e,s){const i=Y.createElement("template");return i.innerHTML=e,i}}function oe(t,e,s=t,i){if(e===X)return e;let r=i!==void 0?s._$Co?.[i]:s._$Cl;const o=Pe(e)?void 0:e._$litDirective$;return r?.constructor!==o&&(r?._$AO?.(!1),o===void 0?r=void 0:(r=new o(t),r._$AT(t,s,i)),i!==void 0?(s._$Co??=[])[i]=r:s._$Cl=r),r!==void 0&&(e=oe(t,r._$AS(t,e.values),r,i)),e}class Fs{constructor(e,s){this._$AV=[],this._$AN=void 0,this._$AD=e,this._$AM=s}get parentNode(){return this._$AM.parentNode}get _$AU(){return this._$AM._$AU}u(e){const{el:{content:s},parts:i}=this._$AD,r=(e?.creationScope??Y).importNode(s,!0);W.currentNode=r;let o=W.nextNode(),a=0,l=0,c=i[0];for(;c!==void 0;){if(a===c.index){let u;c.type===2?u=new fe(o,o.nextSibling,this,e):c.type===1?u=new c.ctor(o,c.name,c.strings,this,e):c.type===6&&(u=new Zs(o,this,e)),this._$AV.push(u),c=i[++l]}a!==c?.index&&(o=W.nextNode(),a++)}return W.currentNode=Y,r}p(e){let s=0;for(const i of this._$AV)i!==void 0&&(i.strings!==void 0?(i._$AI(e,i,s),s+=i.strings.length-2):i._$AI(e[s])),s++}}class fe{get _$AU(){return this._$AM?._$AU??this._$Cv}constructor(e,s,i,r){this.type=2,this._$AH=d,this._$AN=void 0,this._$AA=e,this._$AB=s,this._$AM=i,this.options=r,this._$Cv=r?.isConnected??!0}get parentNode(){let e=this._$AA.parentNode;const s=this._$AM;return s!==void 0&&e?.nodeType===11&&(e=s.parentNode),e}get startNode(){return this._$AA}get endNode(){return this._$AB}_$AI(e,s=this){e=oe(this,e,s),Pe(e)?e===d||e==null||e===""?(this._$AH!==d&&this._$AR(),this._$AH=d):e!==this._$AH&&e!==X&&this._(e):e._$litType$!==void 0?this.$(e):e.nodeType!==void 0?this.T(e):qs(e)?this.k(e):this._(e)}O(e){return this._$AA.parentNode.insertBefore(e,this._$AB)}T(e){this._$AH!==e&&(this._$AR(),this._$AH=this.O(e))}_(e){this._$AH!==d&&Pe(this._$AH)?this._$AA.nextSibling.data=e:this.T(Y.createTextNode(e)),this._$AH=e}$(e){const{values:s,_$litType$:i}=e,r=typeof i=="number"?this._$AC(e):(i.el===void 0&&(i.el=Ae.createElement(ls(i.h,i.h[0]),this.options)),i);if(this._$AH?._$AD===r)this._$AH.p(s);else{const o=new Fs(r,this),a=o.u(this.options);o.p(s),this.T(a),this._$AH=o}}_$AC(e){let s=zt.get(e.strings);return s===void 0&&zt.set(e.strings,s=new Ae(e)),s}k(e){wt(this._$AH)||(this._$AH=[],this._$AR());const s=this._$AH;let i,r=0;for(const o of e)r===s.length?s.push(i=new fe(this.O(Ce()),this.O(Ce()),this,this.options)):i=s[r],i._$AI(o),r++;r<s.length&&(this._$AR(i&&i._$AB.nextSibling,r),s.length=r)}_$AR(e=this._$AA.nextSibling,s){for(this._$AP?.(!1,!0,s);e!==this._$AB;){const i=It(e).nextSibling;It(e).remove(),e=i}}setConnected(e){this._$AM===void 0&&(this._$Cv=e,this._$AP?.(e))}}class Ge{get tagName(){return this.element.tagName}get _$AU(){return this._$AM._$AU}constructor(e,s,i,r,o){this.type=1,this._$AH=d,this._$AN=void 0,this.element=e,this.name=s,this._$AM=r,this.options=o,i.length>2||i[0]!==""||i[1]!==""?(this._$AH=Array(i.length-1).fill(new String),this.strings=i):this._$AH=d}_$AI(e,s=this,i,r){const o=this.strings;let a=!1;if(o===void 0)e=oe(this,e,s,0),a=!Pe(e)||e!==this._$AH&&e!==X,a&&(this._$AH=e);else{const l=e;let c,u;for(e=o[0],c=0;c<o.length-1;c++)u=oe(this,l[i+c],s,c),u===X&&(u=this._$AH[c]),a||=!Pe(u)||u!==this._$AH[c],u===d?e=d:e!==d&&(e+=(u??"")+o[c+1]),this._$AH[c]=u}a&&!r&&this.j(e)}j(e){e===d?this.element.removeAttribute(this.name):this.element.setAttribute(this.name,e??"")}}let js=class extends Ge{constructor(){super(...arguments),this.type=3}j(e){this.element[this.name]=e===d?void 0:e}};class Bs extends Ge{constructor(){super(...arguments),this.type=4}j(e){this.element.toggleAttribute(this.name,!!e&&e!==d)}}class Gs extends Ge{constructor(e,s,i,r,o){super(e,s,i,r,o),this.type=5}_$AI(e,s=this){if((e=oe(this,e,s,0)??d)===X)return;const i=this._$AH,r=e===d&&i!==d||e.capture!==i.capture||e.once!==i.once||e.passive!==i.passive,o=e!==d&&(i===d||r);r&&this.element.removeEventListener(this.name,this,i),o&&this.element.addEventListener(this.name,this,e),this._$AH=e}handleEvent(e){typeof this._$AH=="function"?this._$AH.call(this.options?.host??this.element,e):this._$AH.handleEvent(e)}}class Zs{constructor(e,s,i){this.element=e,this.type=6,this._$AN=void 0,this._$AM=s,this.options=i}get _$AU(){return this._$AM._$AU}_$AI(e){oe(this,e)}}const Qs={I:fe},Ks=xt.litHtmlPolyfillSupport;Ks?.(Ae,fe),(xt.litHtmlVersions??=[]).push("3.3.3");const Ws=(t,e,s)=>{const i=s?.renderBefore??e;let r=i._$litPart$;if(r===void 0){const o=s?.renderBefore??null;i._$litPart$=r=new fe(e.insertBefore(Ce(),o),o,void 0,s??{})}return r._$AI(t),r};/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */const kt=globalThis;let S=class extends ie{constructor(){super(...arguments),this.renderOptions={host:this},this._$Do=void 0}createRenderRoot(){const e=super.createRenderRoot();return this.renderOptions.renderBefore??=e.firstChild,e}update(e){const s=this.render();this.hasUpdated||(this.renderOptions.isConnected=this.isConnected),super.update(e),this._$Do=Ws(s,this.renderRoot,this.renderOptions)}connectedCallback(){super.connectedCallback(),this._$Do?.setConnected(!0)}disconnectedCallback(){super.disconnectedCallback(),this._$Do?.setConnected(!1)}render(){return X}};S._$litElement$=!0,S.finalized=!0,kt.litElementHydrateSupport?.({LitElement:S});const Ys=kt.litElementPolyfillSupport;Ys?.({LitElement:S});(kt.litElementVersions??=[]).push("4.2.2");/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */const k=t=>(e,s)=>{s!==void 0?s.addInitializer(()=>{customElements.define(t,e)}):customElements.define(t,e)};/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */const Xs={attribute:!0,type:String,converter:Re,reflect:!1,hasChanged:$t},Js=(t=Xs,e,s)=>{const{kind:i,metadata:r}=s;let o=globalThis.litPropertyMetadata.get(r);if(o===void 0&&globalThis.litPropertyMetadata.set(r,o=new Map),i==="setter"&&((t=Object.create(t)).wrapped=!0),o.set(s.name,t),i==="accessor"){const{name:a}=s;return{set(l){const c=e.get.call(this);e.set.call(this,l),this.requestUpdate(a,c,t,!0,l)},init(l){return l!==void 0&&this.C(a,void 0,t,l),l}}}if(i==="setter"){const{name:a}=s;return function(l){const c=this[a];e.call(this,l),this.requestUpdate(a,c,t,!0,l)}}throw Error("Unsupported decorator location: "+i)};function f(t){return(e,s)=>typeof s=="object"?Js(t,e,s):((i,r,o)=>{const a=r.hasOwnProperty(o);return r.constructor.createProperty(o,i),a?Object.getOwnPropertyDescriptor(r,o):void 0})(t,e,s)}/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */function y(t){return f({...t,state:!0,attribute:!1})}/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */const ei=(t,e,s)=>(s.configurable=!0,s.enumerable=!0,Reflect.decorate&&typeof e!="object"&&Object.defineProperty(t,e,s),s);/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */function cs(t,e){return(s,i,r)=>{const o=a=>a.renderRoot?.querySelector(t)??null;return ei(s,i,{get(){return o(this)}})}}const ds=()=>({status:"searching",offline:[],liveEvents:!1,groups:[],players:[]}),te=t=>t.playback==="playing"||t.playback==="transitioning",Ze=t=>t.source==="radio"||t.source==="lineIn"||t.source==="tv"||(t.track?.durationSecs??0)===0;function Ut(t){const e=t.track;if(!e)return"Nothing playing";if(t.source==="tv")return"TV";if(t.source==="lineIn")return"Line-In";const s=[];for(const i of[e.title,e.artist??e.station])i&&!s.includes(i)&&s.push(i);return s.join(" · ")}function Qe(t,e=Date.now()){let s=t.positionSecs;t.playback==="playing"&&(s+=Math.max(0,(e-t.positionTimestampMs)/1e3));const i=t.track?.durationSecs??0;return i>0&&(s=Math.min(s,i)),s}function E(t){if(!Number.isFinite(t)||t<0)return"0:00";const e=Math.floor(t),s=i=>String(i).padStart(2,"0");return e>=3600?`${Math.floor(e/3600)}:${s(Math.floor(e/60)%60)}:${s(e%60)}`:`${Math.floor(e/60)}:${s(e%60)}`}const ti=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"],si=["S","M","T","W","T","F","S"],ii=["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];function rt(t){if(t.once)return"Once";const e=new Set(t.days);return e.size===7?"Every day":e.size===5&&[1,2,3,4,5].every(s=>e.has(s))?"Weekdays":e.size===2&&e.has(0)&&e.has(6)?"Weekends":[...e].sort().map(s=>ti[s]).join(" ")}const Te=t=>String(t).padStart(2,"0");class R extends Error{constructor(e){super(`${e} isn't available here`)}}class ri{constructor(){this.listeners=new Set}subscribe(e){return this.listeners.add(e),()=>this.listeners.delete(e)}emit(e){for(const s of this.listeners)s(e)}async setCrossfade(e,s){throw new R("Crossfade")}async playTv(e){throw new R("TV input")}async playLineIn(e,s){throw new R("Line-in")}async services(){return[]}async searchCategories(e){return[]}async search(e,s,i,r){throw new R("Search")}async browse(e,s){throw new R("Browsing")}async playMedia(e,s,i){throw new R("Playing search results")}async beginLink(e){throw new R("Signing in to music services")}async pollLink(e){return!1}async forgetService(e){}async deleteAlarm(e){throw new R("Deleting alarms")}dispose(){this.listeners.clear()}}const pt=["music","radio","playlists","inputs"],oi={music:"Playlists & Albums",radio:"Radio",playlists:"Sonos Playlists",inputs:"Inputs"},Ft=t=>pt.includes(t);function jt(t){const e=t&&typeof t=="object"?t:{},s=l=>Array.isArray(l)?l:[],i=[...new Set(s(e.order).filter(Ft))];for(const l of pt)i.includes(l)||i.push(l);const r=[...new Set(s(e.hidden).filter(Ft))],o=e.tiles&&typeof e.tiles=="object"?e.tiles:{},a=Object.fromEntries(pt.map(l=>[l,[...new Set(s(o[l]).filter(c=>typeof c=="string"))]]));return{order:i,hidden:r,tiles:a}}const ut=["playlists","artists","albums","songs"],D={home:"Home",playlists:"Playlists",artists:"Artists",albums:"Albums",songs:"Songs"},ai=t=>t==="home"||ut.includes(t),ni=["my collection","my music","your library","my library","library","collection","favorites","my favorites"];function li(t){const e={};for(const s of t){if(!s.canBrowse)continue;const i=s.title.toLowerCase(),r=i.includes("playlist")?"playlists":i.includes("album")?"albums":i.includes("track")||i.includes("song")?"songs":i.includes("artist")?"artists":null;r&&!e[r]&&(e[r]=s)}return e}const re=t=>"itemType"in t;class ci extends EventTarget{constructor(e,s={}){super(),this.source=e,this.household=ds(),this.favorites=[],this.playlists=[],this.queue=[],this.alarms=[],this.services=[],this.libraryLoaded=!1,this.servicesLoaded=!1,this.online=!0,this.errorMessage=null,this.notice=null,this.mediaRevision=0,this.lastTrackKey=null,this.libraryLoading=null,this.libraryAgain=!1,this.servicePlaylistCache=new Map,this.servicePlaylistLists=new Map,this.folders=new Map,this.folderLoads=new Map,this.collection=new Map,this.collectionErrors=new Map,this.collectionLoads=new Map,this.queueGroup=null,this.recents=null,this.sleepSeen=new Map,this.storageKey=s.storageKey??"sonora",this.selectedPlayerId=this.load("selectedPlayer")??s.defaultPlayerId??null,this.household=e.household}start(){this.off||(this.off=this.source.subscribe(e=>{switch(e.type){case"household":this.apply(e.household);break;case"queue":this.selectedGroup&&(e.groupId===this.selectedGroup.id||e.groupId===this.selectedGroup.coordinatorId)&&this.loadQueue();break;case"library":this.loadLibrary();break;case"services":this.loadServices();break;case"alarms":this.loadAlarms();break;case"connection":this.online=e.online,this.changed();break}}),this.source.household.groups.length&&this.apply(this.source.household))}stop(){this.off?.(),this.off=void 0}load(e){try{return localStorage.getItem(`${this.storageKey}.${e}`)}catch{return null}}save(e,s){try{s===null?localStorage.removeItem(`${this.storageKey}.${e}`):localStorage.setItem(`${this.storageKey}.${e}`,s)}catch{}}pref(e){return this.load(e)}changed(){this.dispatchEvent(new Event("change"))}get recentSearches(){if(!this.recents)try{const e=JSON.parse(this.pref("recentSearches")??"[]");this.recents=Array.isArray(e)?e.filter(s=>typeof s=="string").slice(0,10):[]}catch{this.recents=[]}return this.recents}setRecents(e){this.recents=e,this.save("recentSearches",e.length?JSON.stringify(e):null),this.changed()}addRecentSearch(e){const s=e.trim();if(s.length<2)return;const i=s.toLowerCase(),r=this.recentSearches.filter(o=>o.toLowerCase()!==i&&!i.startsWith(o.toLowerCase()));this.setRecents([s,...r].slice(0,10))}removeRecentSearch(e){this.setRecents(this.recentSearches.filter(s=>s!==e))}clearRecentSearches(){this.setRecents([])}get groups(){return this.household.groups}get players(){return this.household.players}get isConnected(){return this.household.status==="connected"&&this.household.groups.length>0}get isAnythingPlaying(){return this.groups.some(e=>e.playback==="playing")}get selectedGroup(){const e=this.selectedPlayerId;if(e){const s=this.groups.find(i=>i.memberIds.includes(e));if(s)return s}return this.groups.find(s=>s.playback==="playing")??this.groups[0]}player(e){return this.players.find(s=>s.id===e)}members(e){return e.memberIds.map(s=>this.player(s)).filter(s=>!!s)}coordinator(e){return this.player(e.coordinatorId)}sleepRemaining(e){const s=e.sleepTimerRemainingSecs;if(s==null)return null;const i=this.sleepSeen.get(e.coordinatorId);return i?Math.max(0,i.secs-(Date.now()-i.at)/1e3):s}apply(e){const s=this.selectedGroup;e={...e,groups:e.groups.map(r=>r.track&&!r.track.uri&&r.source!=="tv"&&r.source!=="lineIn"?{...r,track:null}:r)},this.household=e;for(const r of e.groups){const o=r.sleepTimerRemainingSecs,a=this.sleepSeen.get(r.coordinatorId);o==null?this.sleepSeen.delete(r.coordinatorId):(!a||a.secs!==o)&&this.sleepSeen.set(r.coordinatorId,{secs:o,at:Date.now()})}const i=this.selectedGroup;if(i&&(!this.selectedPlayerId||!i.memberIds.includes(this.selectedPlayerId))&&(this.selectedPlayerId=i.coordinatorId),i){const r=`${i.coordinatorId}|${i.track?.uri??""}|${i.track?.title??""}`;r!==this.lastTrackKey||this.queueGroup!==i.coordinatorId?(this.lastTrackKey=r,this.loadQueue()):s&&s.queueLength!==i.queueLength&&this.loadQueue()}e.status==="connected"&&!this.libraryLoaded&&(this.libraryLoaded=!0,this.loadLibrary(),this.source.caps.search&&this.loadServices()),this.changed()}async loadQueue(){const e=this.selectedGroup;if(!e){this.queue=[];return}this.queueGroup=e.coordinatorId;try{const s=await this.source.queue(e.coordinatorId);this.selectedGroup?.coordinatorId===e.coordinatorId&&(this.queue=s,this.changed())}catch{this.queue=[],this.changed()}}loadLibrary(){return this.libraryLoading?(this.libraryAgain=!0,this.libraryLoading):(this.libraryLoading=(async()=>{do this.libraryAgain=!1,await this.fetchLibrary();while(this.libraryAgain);this.libraryLoading=null})(),this.libraryLoading)}async fetchLibrary(){const[e,s]=await Promise.allSettled([this.source.favorites(),this.source.caps.playlists?this.source.playlists():Promise.resolve([])]);e.status==="fulfilled"&&(this.favorites=e.value),s.status==="fulfilled"&&(this.playlists=s.value),this.changed()}async loadAlarms(){if(this.source.caps.alarms)try{this.alarms=await this.source.alarms(),this.changed()}catch(e){this.report(e)}}get visibleFavorites(){return this.services.length?this.favorites.filter(e=>{if(e.serviceId==null)return!0;const s=this.services.find(i=>i.id===e.serviceId);return!s||s.linked}):this.favorites}async loadServices(){try{this.services=await this.source.services()}catch{}this.servicesLoaded=!0,this.changed()}select(e){this.selectedPlayerId=e.coordinatorId,this.save("selectedPlayer",e.coordinatorId),this.lastTrackKey=null,this.queue=[],this.loadQueue(),this.changed()}report(e){this.errorMessage=e instanceof Error?e.message:String(e),clearTimeout(this.errorTimer),this.errorTimer=window.setTimeout(()=>{this.errorMessage=null,this.changed()},4e3),this.changed()}dismissError(){this.errorMessage=null,this.changed()}notify(e){this.notice=e,clearTimeout(this.noticeTimer),this.noticeTimer=window.setTimeout(()=>{this.notice=null,this.changed()},2600),this.changed()}dismissNotice(){this.notice=null,this.changed()}run(e){e().catch(s=>this.report(s))}gid(e){return(e??this.selectedGroup)?.coordinatorId}togglePlayPause(e=this.selectedGroup){const s=this.gid(e);s&&this.run(()=>this.source.togglePlayPause(s))}pause(e=this.selectedGroup){const s=this.gid(e);s&&this.run(()=>this.source.pause(s))}pauseAll(){for(const e of this.groups)te(e)&&this.pause(e)}next(e=this.selectedGroup){const s=this.gid(e);s&&this.run(()=>this.source.next(s))}previous(e=this.selectedGroup){if(!e)return;const s=e.coordinatorId;e.canSeek&&Qe(e)>4?this.run(()=>this.source.seek(s,0)):this.run(()=>this.source.previous(s))}seek(e,s){this.run(()=>this.source.seek(e.coordinatorId,s))}toggleShuffle(e){this.run(()=>this.source.setPlayMode(e.coordinatorId,!e.shuffle,e.repeat))}cycleRepeat(e){const s=e.repeat==="off"?"all":e.repeat==="all"?"one":"off";this.run(()=>this.source.setPlayMode(e.coordinatorId,e.shuffle,s))}setCrossfade(e,s){this.run(()=>this.source.setCrossfade(e.coordinatorId,s))}setGroupVolume(e,s){this.run(()=>this.source.setGroupVolume(e.coordinatorId,Math.max(0,Math.min(100,Math.round(s)))))}toggleGroupMute(e){this.run(()=>this.source.setGroupMute(e.coordinatorId,!e.muted))}setPlayerVolume(e,s){this.run(()=>this.source.setPlayerVolume(e.id,Math.max(0,Math.min(100,Math.round(s)))))}setPlayerMute(e,s){this.run(()=>this.source.setPlayerMute(e.id,s))}setEq(e,s){this.run(()=>this.source.setEq(e.id,s))}playTv(e){this.run(()=>this.source.playTv(e.id))}playLineIn(e,s=this.selectedGroup){const i=this.gid(s);i&&this.run(()=>this.source.playLineIn(i,e.id))}setSleepTimer(e,s){this.run(()=>this.source.setSleepTimer(e.coordinatorId,s))}playItem(e,s="replaceQueue",i=this.selectedGroup){const r=this.gid(i);r&&this.run(()=>this.source.playItem(r,e,s))}playMedia(e,s="playNow",i=this.selectedGroup){const r=this.gid(i);r&&this.run(()=>this.source.playMedia(r,e,s))}playQueue(e){const s=this.gid();s&&this.run(()=>this.source.playQueuePosition(s,e))}removeFromQueue(e){const s=this.gid();s&&(this.queue=this.queue.filter(i=>i.position!==e).map(i=>i.position>e?{...i,position:i.position-1}:i),this.changed(),this.run(async()=>{await this.source.removeQueuePosition(s,e),await this.loadQueue()}))}clearQueue(){const e=this.gid();e&&(this.queue=[],this.changed(),this.run(()=>this.source.clearQueue(e)))}join(e,s){e===s.coordinatorId||s.memberIds.includes(e)||this.run(()=>this.source.join(e,s.coordinatorId))}remove(e,s){if(e.id===this.selectedPlayerId){const i=s.memberIds.find(r=>r!==e.id);i&&(this.selectedPlayerId=i)}this.run(()=>this.source.leave(e.id))}ungroupAll(e){for(const s of e.memberIds)s!==e.coordinatorId&&this.run(()=>this.source.leave(s))}groupAll(e){this.run(()=>this.source.setGroupMembers(e.coordinatorId,this.players.map(s=>s.id)))}saveAlarm(e,s){this.run(async()=>{this.alarms=await this.source.saveAlarm(e,s),this.changed()})}deleteAlarm(e){this.alarms=this.alarms.filter(s=>s.id!==e.id),this.changed(),this.run(async()=>{this.alarms=await this.source.deleteAlarm(e.id),this.changed()})}get homeLayout(){if(!this.layout){let e=null;try{e=JSON.parse(this.pref("homeLayout")??"null")}catch{e=null}this.layout=jt(e)}return this.layout}setHomeLayout(e){this.layout=jt(e),this.save("homeLayout",JSON.stringify(this.layout)),this.changed()}moveSection(e,s){const i=[...this.homeLayout.order],r=i.indexOf(e),o=Math.max(0,Math.min(i.length-1,r+s));r<0||r===o||(i.splice(r,1),i.splice(o,0,e),this.setHomeLayout({...this.homeLayout,order:i}))}toggleSectionHidden(e){const s=this.homeLayout,i=s.hidden.includes(e)?s.hidden.filter(r=>r!==e):[...s.hidden,e];this.setHomeLayout({...s,hidden:i})}setTileOrder(e,s){const i=this.homeLayout;this.setHomeLayout({...i,tiles:{...i.tiles,[e]:s}})}arrange(e,s,i){const r=this.homeLayout.tiles[e];if(!r.length)return s;const o=new Map(r.map((l,c)=>[l,c]));return[...s.filter(l=>o.has(i(l))).sort((l,c)=>o.get(i(l))-o.get(i(c))),...s.filter(l=>!o.has(i(l)))]}serviceName(e){return this.services.find(s=>s.id===e)?.name??"Service"}need(e,s){if(!e)throw new R(s);return e}async edit(e,s,i=!0){try{const r=await e();return s&&this.notify(typeof s=="function"?s(r):s),r}catch(r){this.report(r);return}finally{i&&this.loadLibrary()}}addFavorite(e){const s=this.source;return this.edit(()=>this.need(s.addFavorite,"Adding favorites").call(s,e),`Added “${e.title}” to Favorites`)}removeFavorites(e){const s=this.source,i=new Set(e.map(r=>r.id));return this.favorites=this.favorites.filter(r=>!i.has(r.id)),this.changed(),this.edit(async()=>{const r=this.need(s.removeFavorite,"Removing favorites");for(const o of i)await r.call(s,o)},e.length?`Removed “${e[0].title}” from Favorites`:void 0)}createPlaylist(e){const s=this.source;return this.edit(()=>this.need(s.createPlaylist,"Creating playlists").call(s,e),`Created “${e}”`)}saveQueueAsPlaylist(e,s=this.selectedGroup){const i=this.gid(s),r=this.source;return i?this.edit(()=>this.need(r.saveQueue,"Saving the queue").call(r,i,e),`Saved Queue as “${e}”`):Promise.resolve(void 0)}addToPlaylist(e,s){const i=this.source,r=re(s)?{item:s}:{itemId:s.id};return this.edit(()=>this.need(i.addToPlaylist,"Adding to playlists").call(i,e.id,r),`Added to ${e.title}`)}async addToNewPlaylist(e,s){const i=this.source;return this.edit(async()=>{const r=await this.need(i.createPlaylist,"Creating playlists").call(i,e);return await this.need(i.addToPlaylist,"Adding to playlists").call(i,r.id,re(s)?{item:s}:{itemId:s.id}),r},`Added to ${e}`)}renamePlaylist(e,s){const i=this.source;return this.playlists=this.playlists.map(r=>r.id===e.id?{...r,title:s}:r),this.changed(),this.edit(()=>this.need(i.renamePlaylist,"Renaming playlists").call(i,e.id,s))}deletePlaylist(e){const s=this.source;return this.playlists=this.playlists.filter(i=>i.id!==e.id),this.changed(),this.edit(()=>this.need(s.deletePlaylist,"Deleting playlists").call(s,e.id),`Deleted “${e.title}”`)}playlistTracks(e){const s=this.source;return this.need(s.playlistTracks,"Playlist tracks").call(s,e)}async removeFromPlaylist(e,s){const i=this.source;return!!await this.edit(async()=>(await this.need(i.removeFromPlaylist,"Editing playlists").call(i,e.id,s),!0),void 0,!1)}async moveInPlaylist(e,s,i){const r=this.source;return!!await this.edit(async()=>(await this.need(r.moveInPlaylist,"Editing playlists").call(r,e.id,s,i),!0),void 0,!1)}servicePlaylists(e,s=!1){const i=this.source;let r=s?void 0:this.servicePlaylistCache.get(e);if(!r){const o=i.caps.servicePlaylists&&i.servicePlaylists?i.servicePlaylists(e):Promise.resolve([]);r=o,this.servicePlaylistCache.set(e,o),o.then(a=>{this.servicePlaylistCache.get(e)===o&&(this.servicePlaylistLists.set(e,a),this.changed())},()=>{this.servicePlaylistCache.get(e)===o&&(this.servicePlaylistCache.delete(e),this.servicePlaylistLists.has(e)||this.servicePlaylistLists.set(e,[]),this.changed())})}return r}servicePlaylistsChanged(e){this.servicePlaylistCache.delete(e),this.servicePlaylistLists.has(e)&&this.servicePlaylists(e).catch(()=>{}),this.mediaRevision++,this.changed()}get libraryServices(){return this.source.caps.library?this.services.filter(e=>e.linked):[]}servicePlaylistItems(e){return this.servicePlaylistLists.get(e)}loadServicePlaylists(e,s=!1){!s&&(this.servicePlaylistLists.has(e)||this.servicePlaylistCache.has(e))||this.servicePlaylists(e,s).catch(()=>{})}collectionFolder(e,s){const i=this.folders.get(e);return i?i[s]??null:void 0}collectionItems(e,s){return this.collection.get(`${e}/${s}`)}collectionError(e,s){return this.collectionErrors.get(`${e}/${s}`)}loadFolders(e){let s=this.folderLoads.get(e);return s||(s=(async()=>{try{const i=await this.source.browse(e,"root"),r=a=>a.title.toLowerCase(),o=i.find(a=>a.canBrowse&&ni.includes(r(a)))??i.find(a=>a.canBrowse&&(r(a).includes("collection")||r(a).includes("library")));return li(o?await this.source.browse(e,o.id):i)}catch{return{}}})().then(i=>(this.folders.set(e,i),this.changed(),i)),this.folderLoads.set(e,s)),s}loadCollectionItems(e,s,i=!1){const r=`${e}/${s}`,o=this.collectionLoads.get(r);if(o)return o;const a=this.folders.get(e);if(!i&&(this.collection.has(r)||this.collectionErrors.has(r)||a&&!a[s]))return Promise.resolve();i&&a&&!Object.keys(a).length&&(this.folders.delete(e),this.folderLoads.delete(e));const l=(async()=>{const c=(await this.loadFolders(e))[s];if(c){try{const u=await this.source.browse(e,c.id);this.collection.set(r,u),this.collectionErrors.delete(r)}catch(u){this.collectionErrors.set(r,u instanceof Error?u.message:String(u))}this.changed()}})().finally(()=>this.collectionLoads.delete(r));return this.collectionLoads.set(r,l),l}async createServicePlaylist(e,s,i){const r=this.source,o=await this.edit(async()=>{const a=await this.need(r.createServicePlaylist,"Creating playlists").call(r,e,s);return i&&await this.need(r.addToServicePlaylist,"Adding to playlists").call(r,a,i),a},i?`Added to ${s}`:`Created “${s}”`,!1);return this.servicePlaylistsChanged(e),o}addToServicePlaylist(e,s){const i=this.source;return this.edit(()=>this.need(i.addToServicePlaylist,"Adding to playlists").call(i,e,s),`Added to ${e.title}`,!1)}async renameServicePlaylist(e,s){const i=this.source,r=await this.edit(()=>this.need(i.renameServicePlaylist,"Renaming playlists").call(i,e,s),`Renamed to “${s}”`,!1);return this.servicePlaylistsChanged(e.serviceId),r}async deleteServicePlaylist(e){const s=this.source,i=await this.edit(()=>this.need(s.deleteServicePlaylist,"Deleting playlists").call(s,e),`Deleted “${e.title}”`,!1);return this.servicePlaylistsChanged(e.serviceId),i}}class hs{constructor(e,s){this.host=e,this.store=s,this.handler=()=>this.host.requestUpdate(),e.addController(this)}hostConnected(){this.rebind()}hostUpdate(){this.rebind()}hostDisconnected(){this.bound?.removeEventListener("change",this.handler),this.bound=void 0}rebind(){const e=this.store();e!==this.bound&&(this.bound?.removeEventListener("change",this.handler),this.bound=e,e?.addEventListener("change",this.handler))}}/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */const di={CHILD:2},ps=t=>(...e)=>({_$litDirective$:t,values:e});let us=class{constructor(e){}get _$AU(){return this._$AM._$AU}_$AT(e,s,i){this._$Ct=e,this._$AM=s,this._$Ci=i}_$AS(e,s){return this.update(e,s)}update(e,s){return this.render(...s)}};/**
 * @license
 * Copyright 2020 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */const{I:hi}=Qs,Bt=t=>t,Gt=()=>document.createComment(""),$e=(t,e,s)=>{const i=t._$AA.parentNode,r=e===void 0?t._$AB:e._$AA;if(s===void 0){const o=i.insertBefore(Gt(),r),a=i.insertBefore(Gt(),r);s=new hi(o,a,t,t.options)}else{const o=s._$AB.nextSibling,a=s._$AM,l=a!==t;if(l){let c;s._$AQ?.(t),s._$AM=t,s._$AP!==void 0&&(c=t._$AU)!==a._$AU&&s._$AP(c)}if(o!==r||l){let c=s._$AA;for(;c!==o;){const u=Bt(c).nextSibling;Bt(i).insertBefore(c,r),c=u}}}return s},Z=(t,e,s=t)=>(t._$AI(e,s),t),pi={},ms=(t,e=pi)=>t._$AH=e,ui=t=>t._$AH,ot=t=>{t._$AR(),t._$AA.remove()};/**
 * @license
 * Copyright 2021 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */const mi=ps(class extends us{constructor(){super(...arguments),this.key=d}render(t,e){return this.key=t,e}update(t,[e,s]){return e!==this.key&&(ms(t),this.key=e),s}});var Ct="M4.93,4.93C3.12,6.74 2,9.24 2,12C2,14.76 3.12,17.26 4.93,19.07L6.34,17.66C4.89,16.22 4,14.22 4,12C4,9.79 4.89,7.78 6.34,6.34L4.93,4.93M19.07,4.93L17.66,6.34C19.11,7.78 20,9.79 20,12C20,14.22 19.11,16.22 17.66,17.66L19.07,19.07C20.88,17.26 22,14.76 22,12C22,9.24 20.88,6.74 19.07,4.93M7.76,7.76C6.67,8.85 6,10.35 6,12C6,13.65 6.67,15.15 7.76,16.24L9.17,14.83C8.45,14.11 8,13.11 8,12C8,10.89 8.45,9.89 9.17,9.17L7.76,7.76M16.24,7.76L14.83,9.17C15.55,9.89 16,10.89 16,12C16,13.11 15.55,14.11 14.83,14.83L16.24,16.24C17.33,15.15 18,13.65 18,12C18,10.35 17.33,8.85 16.24,7.76M12,10A2,2 0 0,0 10,12A2,2 0 0,0 12,14A2,2 0 0,0 14,12A2,2 0 0,0 12,10Z",gs="M11,14C12,14 13.05,14.16 14.2,14.44C13.39,15.31 13,16.33 13,17.5C13,18.39 13.25,19.23 13.78,20H3V18C3,16.81 3.91,15.85 5.74,15.12C7.57,14.38 9.33,14 11,14M11,12C9.92,12 9,11.61 8.18,10.83C7.38,10.05 7,9.11 7,8C7,6.92 7.38,6 8.18,5.18C9,4.38 9.92,4 11,4C12.11,4 13.05,4.38 13.83,5.18C14.61,6 15,6.92 15,8C15,9.11 14.61,10.05 13.83,10.83C13.05,11.61 12.11,12 11,12M18.5,10H20L22,10V12H20V17.5A2.5,2.5 0 0,1 17.5,20A2.5,2.5 0 0,1 15,17.5A2.5,2.5 0 0,1 17.5,15C17.86,15 18.19,15.07 18.5,15.21V10Z",fs="M12,11A1,1 0 0,0 11,12A1,1 0 0,0 12,13A1,1 0 0,0 13,12A1,1 0 0,0 12,11M12,16.5C9.5,16.5 7.5,14.5 7.5,12C7.5,9.5 9.5,7.5 12,7.5C14.5,7.5 16.5,9.5 16.5,12C16.5,14.5 14.5,16.5 12,16.5M12,2A10,10 0 0,0 2,12A10,10 0 0,0 12,22A10,10 0 0,0 22,12A10,10 0 0,0 12,2Z",gi="M11,15H13V17H11V15M11,7H13V13H11V7M12,2C6.47,2 2,6.5 2,12A10,10 0 0,0 12,22A10,10 0 0,0 22,12A10,10 0 0,0 12,2M12,20A8,8 0 0,1 4,12A8,8 0 0,1 12,4A8,8 0 0,1 20,12A8,8 0 0,1 12,20Z",fi="M20,11V13H8L13.5,18.5L12.08,19.92L4.16,12L12.08,4.08L13.5,5.5L8,11H20Z",vs="M11 6V12H5V6H7V2C7 1.45 7.45 1 8 1S9 1.45 9 2V6H11M5 14V16C5 17.3 5.84 18.4 7 18.82V23H9V18.82C10.16 18.4 11 17.3 11 16V14H5M17 6V2C17 1.45 16.55 1 16 1S15 1.45 15 2V6H13V12H19V6H17M13 14V16C13 17.3 13.84 18.4 15 18.82V23H17V18.82C18.16 18.4 19 17.3 19 16V14H13Z",vi="M18 10V7A2 2 0 0 0 16 5H8A2 2 0 0 0 6 7V10A2 2 0 0 0 4 12V17H5.33L6 19H7L7.67 17H16.33L17 19H18L18.67 17H20V12A2 2 0 0 0 18 10M11 10H8V7H11M16 10H13V7H16Z",yi="M9 3V18H12V3H9M12 5L16 18L19 17L15 4L12 5M5 5V18H8V5H5M3 19V21H21V19H3Z",bi="M5,11L6.5,6.5H17.5L19,11M17.5,16A1.5,1.5 0 0,1 16,14.5A1.5,1.5 0 0,1 17.5,13A1.5,1.5 0 0,1 19,14.5A1.5,1.5 0 0,1 17.5,16M6.5,16A1.5,1.5 0 0,1 5,14.5A1.5,1.5 0 0,1 6.5,13A1.5,1.5 0 0,1 8,14.5A1.5,1.5 0 0,1 6.5,16M18.92,6C18.72,5.42 18.16,5 17.5,5H6.5C5.84,5 5.28,5.42 5.08,6L3,12V20A1,1 0 0,0 4,21H5A1,1 0 0,0 6,20V19H18V20A1,1 0 0,0 19,21H20A1,1 0 0,0 21,20V12L18.92,6Z",$i="M21,7L9,19L3.5,13.5L4.91,12.09L9,16.17L19.59,5.59L21,7Z",xi="M7.41,8.58L12,13.17L16.59,8.58L18,10L12,16L6,10L7.41,8.58Z",wi="M15.41,16.58L10.83,12L15.41,7.41L14,6L8,12L14,18L15.41,16.58Z",ki="M8.59,16.58L13.17,12L8.59,7.41L10,6L16,12L10,18L8.59,16.58Z",Ci="M7.41,15.41L12,10.83L16.59,15.41L18,14L12,8L6,14L7.41,15.41Z",Pi="M19,6.41L17.59,5L12,10.59L6.41,5L5,6.41L10.59,12L5,17.59L6.41,19L12,13.41L17.59,19L19,17.59L13.41,12L19,6.41Z",Ai="M6,19A2,2 0 0,0 8,21H16A2,2 0 0,0 18,19V7H6V19M8,9H16V19H8V9M15.5,4L14.5,3H9.5L8.5,4H5V6H19V4H15.5Z",Li="M6,2C4.89,2 4,2.89 4,4V12C4,13.11 4.89,14 6,14H18C19.11,14 20,13.11 20,12V4C20,2.89 19.11,2 18,2H6M6,4H18V12H6V4M4,15C2.89,15 2,15.89 2,17V20C2,21.11 2.89,22 4,22H20C21.11,22 22,21.11 22,20V17C22,15.89 21.11,15 20,15H4M8,17H20V20H8V17M9,17.75V19.25H13V17.75H9M15,17.75V19.25H19V17.75H15Z",_i="M12,3C10.89,3 10,3.89 10,5H3V19H2V21H22V19H21V5C21,3.89 20.11,3 19,3H12M12,5H19V19H12V5M5,11H7V13H5V11Z",Mi="M16,12A2,2 0 0,1 18,10A2,2 0 0,1 20,12A2,2 0 0,1 18,14A2,2 0 0,1 16,12M10,12A2,2 0 0,1 12,10A2,2 0 0,1 14,12A2,2 0 0,1 12,14A2,2 0 0,1 10,12M4,12A2,2 0 0,1 6,10A2,2 0 0,1 8,12A2,2 0 0,1 6,14A2,2 0 0,1 4,12Z",Si="M21 11H3V9H21V11M21 13H3V15H21V13Z",Hi="M20.57,14.86L22,13.43L20.57,12L17,15.57L8.43,7L12,3.43L10.57,2L9.14,3.43L7.71,2L5.57,4.14L4.14,2.71L2.71,4.14L4.14,5.57L2,7.71L3.43,9.14L2,10.57L3.43,12L7,8.43L15.57,17L12,20.57L13.43,22L14.86,20.57L16.29,22L18.43,19.86L19.86,21.29L21.29,19.86L19.86,18.43L22,16.29L20.57,14.86Z",Ei="M2,5.27L3.28,4L20,20.72L18.73,22L15.65,18.92C14.5,19.3 13.28,19.5 12,19.5C7,19.5 2.73,16.39 1,12C1.69,10.24 2.79,8.69 4.19,7.46L2,5.27M12,9A3,3 0 0,1 15,12C15,12.35 14.94,12.69 14.83,13L11,9.17C11.31,9.06 11.65,9 12,9M12,4.5C17,4.5 21.27,7.61 23,12C22.18,14.08 20.79,15.88 19,17.19L17.58,15.76C18.94,14.82 20.06,13.54 20.82,12C19.17,8.64 15.76,6.5 12,6.5C10.91,6.5 9.84,6.68 8.84,7L7.3,5.47C8.74,4.85 10.33,4.5 12,4.5M3.18,12C4.83,15.36 8.24,17.5 12,17.5C12.69,17.5 13.37,17.43 14,17.29L11.72,15C10.29,14.85 9.15,13.71 9,12.28L5.6,8.87C4.61,9.72 3.78,10.78 3.18,12Z",Vi="M12,9A3,3 0 0,1 15,12A3,3 0 0,1 12,15A3,3 0 0,1 9,12A3,3 0 0,1 12,9M12,4.5C17,4.5 21.27,7.61 23,12C21.27,16.39 17,19.5 12,19.5C7,19.5 2.73,16.39 1,12C2.73,7.61 7,4.5 12,4.5M3.18,12C4.83,15.36 8.24,17.5 12,17.5C15.76,17.5 19.17,15.36 20.82,12C19.17,8.64 15.76,6.5 12,6.5C8.24,6.5 4.83,8.64 3.18,12Z",Ti="M20,18H4V8H20M20,6H12L10,4H4C2.89,4 2,4.89 2,6V18A2,2 0 0,0 4,20H20A2,2 0 0,0 22,18V8C22,6.89 21.1,6 20,6Z",Ii="M7,5H21V7H7V5M7,13V11H21V13H7M4,4.5A1.5,1.5 0 0,1 5.5,6A1.5,1.5 0 0,1 4,7.5A1.5,1.5 0 0,1 2.5,6A1.5,1.5 0 0,1 4,4.5M4,10.5A1.5,1.5 0 0,1 5.5,12A1.5,1.5 0 0,1 4,13.5A1.5,1.5 0 0,1 2.5,12A1.5,1.5 0 0,1 4,10.5M7,19V17H21V19H7M4,16.5A1.5,1.5 0 0,1 5.5,18A1.5,1.5 0 0,1 4,19.5A1.5,1.5 0 0,1 2.5,18A1.5,1.5 0 0,1 4,16.5Z",Oi="M13.5,8H12V13L16.28,15.54L17,14.33L13.5,12.25V8M13,3A9,9 0 0,0 4,12H1L4.96,16.03L9,12H6A7,7 0 0,1 13,5A7,7 0 0,1 20,12A7,7 0 0,1 13,19C11.07,19 9.32,18.21 8.06,16.94L6.64,18.36C8.27,20 10.5,21 13,21A9,9 0 0,0 22,12A9,9 0 0,0 13,3",Ri="M12 5.69L17 10.19V18H15V12H9V18H7V10.19L12 5.69M12 3L2 12H5V20H11V14H13V20H19V12H22",Di="M17,8C8,10 5.9,16.17 3.82,21.34L5.71,22L6.66,19.7C7.14,19.87 7.64,20 8,20C19,20 22,3 22,3C21,5 14,5.25 9,6.25C4,7.25 2,11.5 2,13.5C2,15.5 3.75,17.25 3.75,17.25C7,8 17,8 17,8Z",Ni="M9.5,3A6.5,6.5 0 0,1 16,9.5C16,11.11 15.41,12.59 14.44,13.73L14.71,14H15.5L20.5,19L19,20.5L14,15.5V14.71L13.73,14.44C12.59,15.41 11.11,16 9.5,16A6.5,6.5 0 0,1 3,9.5A6.5,6.5 0 0,1 9.5,3M9.5,5C7,5 5,7 5,9.5C5,12 7,14 9.5,14C12,14 14,12 14,9.5C14,7 12,5 9.5,5Z",qi="M19,13H5V11H19V13Z",Pt="M12 3V13.55C11.41 13.21 10.73 13 10 13C7.79 13 6 14.79 6 17S7.79 21 10 21 14 19.21 14 17V7H18V3H12Z",zi="M14,3V5H17.59L7.76,14.83L9.17,16.24L19,6.41V10H21V3M19,19H5V5H12V3H5C3.89,3 3,3.9 3,5V19A2,2 0 0,0 5,21H19A2,2 0 0,0 21,19V12H19V19Z",ys="M17.5,12A1.5,1.5 0 0,1 16,10.5A1.5,1.5 0 0,1 17.5,9A1.5,1.5 0 0,1 19,10.5A1.5,1.5 0 0,1 17.5,12M14.5,8A1.5,1.5 0 0,1 13,6.5A1.5,1.5 0 0,1 14.5,5A1.5,1.5 0 0,1 16,6.5A1.5,1.5 0 0,1 14.5,8M9.5,8A1.5,1.5 0 0,1 8,6.5A1.5,1.5 0 0,1 9.5,5A1.5,1.5 0 0,1 11,6.5A1.5,1.5 0 0,1 9.5,8M6.5,12A1.5,1.5 0 0,1 5,10.5A1.5,1.5 0 0,1 6.5,9A1.5,1.5 0 0,1 8,10.5A1.5,1.5 0 0,1 6.5,12M12,3A9,9 0 0,0 3,12A9,9 0 0,0 12,21A1.5,1.5 0 0,0 13.5,19.5C13.5,19.11 13.35,18.76 13.11,18.5C12.88,18.23 12.73,17.88 12.73,17.5A1.5,1.5 0 0,1 14.23,16H16A5,5 0 0,0 21,11C21,6.58 16.97,3 12,3Z",Ui="M14,19H18V5H14M6,19H10V5H6V19Z",Fi="M14.06,9L15,9.94L5.92,19H5V18.08L14.06,9M17.66,3C17.41,3 17.15,3.1 16.96,3.29L15.13,5.12L18.88,8.87L20.71,7.04C21.1,6.65 21.1,6 20.71,5.63L18.37,3.29C18.17,3.09 17.92,3 17.66,3M14.06,6.19L3,17.25V21H6.75L17.81,9.94L14.06,6.19Z",ji="M8,5.14V19.14L19,12.14L8,5.14Z",bs="M15,6H3V8H15V6M15,10H3V12H15V10M3,16H11V14H3V16M17,6V14.18C16.69,14.07 16.35,14 16,14A3,3 0 0,0 13,17A3,3 0 0,0 16,20A3,3 0 0,0 19,17V8H22V6H17Z",Bi="M3 10H14V12H3V10M3 6H14V8H3V6M3 14H10V16H3V14M16 13V21L22 17L16 13Z",Gi="M3 16H10V14H3M18 14V10H16V14H12V16H16V20H18V16H22V14M14 6H3V8H14M14 10H3V12H14V10Z",Zi="M19,13H13V19H11V13H5V11H11V5H13V11H19V13Z",Qi="M2,15C3.67,14.25 5.33,13.5 7,13.17V5A3,3 0 0,1 10,2C11.31,2 12.42,2.83 12.83,4H10A1,1 0 0,0 9,5V6H14V5A3,3 0 0,1 17,2C18.31,2 19.42,2.83 19.83,4H17A1,1 0 0,0 16,5V14.94C18,14.62 20,13 22,13V15C19.78,15 17.56,17 15.33,17C13.11,17 10.89,15 8.67,15C6.44,15 4.22,16 2,17V15M14,8H9V10H14V8M14,12H9V13C10.67,13.16 12.33,14.31 14,14.79V12M2,19C4.22,18 6.44,17 8.67,17C10.89,17 13.11,19 15.33,19C17.56,19 19.78,17 22,17V19C19.78,19 17.56,21 15.33,21C13.11,21 10.89,19 8.67,19C6.44,19 4.22,20 2,21V19Z",Ki="M17.65,6.35C16.2,4.9 14.21,4 12,4A8,8 0 0,0 4,12A8,8 0 0,0 12,20C15.73,20 18.84,17.45 19.73,14H17.65C16.83,16.33 14.61,18 12,18A6,6 0 0,1 6,12A6,6 0 0,1 12,6C13.66,6 15.14,6.69 16.22,7.78L13,11H20V4L17.65,6.35Z",Wi="M17,17H7V14L3,18L7,22V19H19V13H17M7,7H17V10L21,6L17,2V5H5V11H7V7Z",Yi="M13,15V9H12L10,10V11H11.5V15M17,17H7V14L3,18L7,22V19H19V13H17M7,7H17V10L21,6L17,2V5H5V11H7V7Z",Xi="M21,14V15C21,16.91 19.93,18.57 18.35,19.41L19,22H17L16.5,20C16.33,20 16.17,20 16,20H8C7.83,20 7.67,20 7.5,20L7,22H5L5.65,19.41C4.07,18.57 3,16.91 3,15V14H2V12H20V5A1,1 0 0,0 19,4C18.5,4 18.12,4.34 18,4.79C18.63,5.33 19,6.13 19,7H13A3,3 0 0,1 16,4C16.06,4 16.11,4 16.17,4C16.58,2.84 17.69,2 19,2A3,3 0 0,1 22,5V14H21V14M19,14H5V15A3,3 0 0,0 8,18H16A3,3 0 0,0 19,15V14Z",Ji="M17,3L22.25,7.5L17,12L22.25,16.5L17,21V18H14.26L11.44,15.18L13.56,13.06L15.5,15H17V12L17,9H15.5L6.5,18H2V15H5.26L14.26,6H17V3M2,6H6.5L9.32,8.82L7.2,10.94L5.26,9H2V6Z",Zt="M11,9H9V2H7V9H5V2H3V9C3,11.12 4.66,12.84 6.75,12.97V22H9.25V12.97C11.34,12.84 13,11.12 13,9V2H11V9M16,6V14H18.5V22H21V2C18.24,2 16,4.24 16,6Z",er="M16,18H18V6H16M6,18L14.5,12L6,6V18Z",tr="M6,18V6H8V18H6M9.5,12L18,6V18L9.5,12Z",sr="M23,12H17V10L20.39,6H17V4H23V6L19.62,10H23V12M15,16H9V14L12.39,10H9V8H15V10L11.62,14H15V16M7,20H1V18L4.39,14H1V12H7V14L3.62,18H7V20Z",at="M12.5 7C12.5 5.89 13.39 5 14.5 5H18C19.1 5 20 5.9 20 7V9.16C18.84 9.57 18 10.67 18 11.97V14H12.5V7M6 11.96V14H11.5V7C11.5 5.89 10.61 5 9.5 5H6C4.9 5 4 5.9 4 7V9.15C5.16 9.56 6 10.67 6 11.96M20.66 10.03C19.68 10.19 19 11.12 19 12.12V15H5V12C5 10.9 4.11 10 3 10S1 10.9 1 12V17C1 18.1 1.9 19 3 19V21H5V19H19V21H21V19C22.1 19 23 18.1 23 17V12C23 10.79 21.91 9.82 20.66 10.03Z",mt="M12,12A3,3 0 0,0 9,15A3,3 0 0,0 12,18A3,3 0 0,0 15,15A3,3 0 0,0 12,12M12,20A5,5 0 0,1 7,15A5,5 0 0,1 12,10A5,5 0 0,1 17,15A5,5 0 0,1 12,20M12,4A2,2 0 0,1 14,6A2,2 0 0,1 12,8C10.89,8 10,7.1 10,6C10,4.89 10.89,4 12,4M17,2H7C5.89,2 5,2.89 5,4V20A2,2 0 0,0 7,22H17A2,2 0 0,0 19,20V4C19,2.89 18.1,2 17,2Z",ir="M12,17.27L18.18,21L16.54,13.97L22,9.24L14.81,8.62L12,2L9.19,8.62L2,9.24L7.45,13.97L5.82,21L12,17.27Z",rr="M22.1 21.5L2.4 1.7L1.1 3L6.9 8.8L2 9.2L7.5 14L5.9 21L12.1 17.3L18.3 21L18 19.8L20.9 22.7L22.1 21.5M15.8 17.7L12 15.4L8.2 17.7L9.2 13.4L5.9 10.5L8.4 10.3L15.8 17.7M11.2 8L10 6.8L12 2L14.8 8.6L22 9.2L16.9 13.6L15.8 12.5L18.2 10.5L13.8 10.1L12.1 6.1L11.2 8Z",or="M5.8 21L7.4 14L2 9.2L9.2 8.6L12 2L14.8 8.6L22 9.2L18.8 12H18C17.3 12 16.6 12.1 15.9 12.4L18.1 10.5L13.7 10.1L12 6.1L10.3 10.1L5.9 10.5L9.2 13.4L8.2 17.7L12 15.4L12.5 15.7C12.3 16.2 12.1 16.8 12.1 17.3L5.8 21M17 14V17H14V19H17V22H19V19H22V17H19V14H17Z",ar="M18,18H6V6H18V18Z",nr="M21,9L17,5V8H10V10H17V13M7,11L3,15L7,19V16H14V14H7V11Z",Qt="M15.75 19.13C14.92 19.13 14.25 18.29 14.25 17.25C14.25 16.22 14.92 15.38 15.75 15.38C16.58 15.38 17.25 16.22 17.25 17.25C17.25 18.29 16.58 19.13 15.75 19.13M12 11.25C10.76 11.25 9.75 10.41 9.75 9.38C9.75 8.34 10.76 7.5 12 7.5C13.24 7.5 14.25 8.34 14.25 9.38C14.25 10.41 13.24 11.25 12 11.25M8.25 19.13C7.42 19.13 6.75 18.29 6.75 17.25C6.75 16.22 7.42 15.38 8.25 15.38C9.08 15.38 9.75 16.22 9.75 17.25C9.75 18.29 9.08 19.13 8.25 19.13M12 8.25C12.41 8.25 12.75 8.59 12.75 9C12.75 9.41 12.41 9.75 12 9.75C11.59 9.75 11.25 9.41 11.25 9C11.25 8.59 11.59 8.25 12 8.25M18.75 12C18.43 12 18.12 12.07 17.84 12.2C17.36 11.59 16.71 11.07 15.93 10.67C16.5 9.87 16.84 8.9 16.84 7.85C16.84 7.83 16.84 7.81 16.84 7.79C17.93 7.56 18.75 6.59 18.75 5.42C18.75 4.09 17.66 3 16.33 3C15.64 3 15 3.29 14.58 3.75C13.83 3.28 12.95 3 12 3C11.05 3 10.16 3.28 9.42 3.75C9 3.29 8.36 3 7.67 3C6.34 3 5.25 4.09 5.25 5.42C5.25 6.58 6.07 7.55 7.15 7.79C7.15 7.81 7.15 7.83 7.15 7.85C7.15 8.9 7.5 9.88 8.06 10.67C7.29 11.07 6.64 11.59 6.16 12.2C5.88 12.07 5.57 12 5.25 12C4 12 3 13 3 14.25C3 15.5 4 16.5 5.25 16.5C5.27 16.5 5.29 16.5 5.31 16.5C5.27 16.74 5.25 17 5.25 17.25C5.25 19.32 6.59 21 8.25 21C9.26 21 10.15 20.37 10.7 19.41C11.12 19.47 11.55 19.5 12 19.5C12.45 19.5 12.88 19.47 13.3 19.41C13.85 20.37 14.74 21 15.75 21C17.41 21 18.75 19.32 18.75 17.25C18.75 17 18.73 16.74 18.69 16.5C18.71 16.5 18.73 16.5 18.75 16.5C20 16.5 21 15.5 21 14.25C21 13 20 12 18.75 12",Le="M21,17H3V5H21M21,3H3A2,2 0 0,0 1,5V17A2,2 0 0,0 3,19H8V21H16V19H21A2,2 0 0,0 23,17V5A2,2 0 0,0 21,3Z",lr="M12,20A7,7 0 0,1 5,13A7,7 0 0,1 12,6A7,7 0 0,1 19,13A7,7 0 0,1 12,20M19.03,7.39L20.45,5.97C20,5.46 19.55,5 19.04,4.56L17.62,6C16.07,4.74 14.12,4 12,4A9,9 0 0,0 3,13A9,9 0 0,0 12,22C17,22 21,17.97 21,13C21,10.88 20.26,8.93 19.03,7.39M11,14H13V8H11M15,1H9V3H15V1Z",cr="M8 13C6.14 13 4.59 14.28 4.14 16H2V18H4.14C4.59 19.72 6.14 21 8 21S11.41 19.72 11.86 18H22V16H11.86C11.41 14.28 9.86 13 8 13M8 19C6.9 19 6 18.1 6 17C6 15.9 6.9 15 8 15S10 15.9 10 17C10 18.1 9.1 19 8 19M19.86 6C19.41 4.28 17.86 3 16 3S12.59 4.28 12.14 6H2V8H12.14C12.59 9.72 14.14 11 16 11S19.41 9.72 19.86 8H22V6H19.86M16 9C14.9 9 14 8.1 14 7C14 5.9 14.9 5 16 5S18 5.9 18 7C18 8.1 17.1 9 16 9Z",dr="M12,18.17L8.83,15L7.42,16.41L12,21L16.59,16.41L15.17,15M12,5.83L15.17,9L16.58,7.59L12,3L7.41,7.59L8.83,9L12,5.83Z",$s="M14,3.23V5.29C16.89,6.15 19,8.83 19,12C19,15.17 16.89,17.84 14,18.7V20.77C18,19.86 21,16.28 21,12C21,7.72 18,4.14 14,3.23M16.5,12C16.5,10.23 15.5,8.71 14,7.97V16C15.5,15.29 16.5,13.76 16.5,12M3,9V15H7L12,20V4L7,9H3Z",hr="M7,9V15H11L16,20V4L11,9H7Z",pr="M5,9V15H9L14,20V4L9,9M18.5,12C18.5,10.23 17.5,8.71 16,7.97V16C17.5,15.29 18.5,13.76 18.5,12Z",xs="M12,4L9.91,6.09L12,8.18M4.27,3L3,4.27L7.73,9H3V15H7L12,20V13.27L16.25,17.53C15.58,18.04 14.83,18.46 14,18.7V20.77C15.38,20.45 16.63,19.82 17.68,18.96L19.73,21L21,19.73L12,10.73M19,12C19,12.94 18.8,13.82 18.46,14.64L19.97,16.15C20.62,14.91 21,13.5 21,12C21,7.72 18,4.14 14,3.23V5.29C16.89,6.15 19,8.83 19,12M16.5,12C16.5,10.23 15.5,8.71 14,7.97V10.18L16.45,12.63C16.5,12.43 16.5,12.21 16.5,12Z",ur="M3.55 19.09L4.96 20.5L6.76 18.71L5.34 17.29M12 6C8.69 6 6 8.69 6 12S8.69 18 12 18 18 15.31 18 12C18 8.68 15.31 6 12 6M20 13H23V11H20M17.24 18.71L19.04 20.5L20.45 19.09L18.66 17.29M20.45 5L19.04 3.6L17.24 5.39L18.66 6.81M13 1H11V4H13M6.76 5.39L4.96 3.6L3.55 5L5.34 6.81L6.76 5.39M1 13H4V11H1M13 20H11V23H13",mr="M2.28,3L1,4.27L2.47,5.74C2.04,6 1.61,6.29 1.2,6.6L3,9C3.53,8.6 4.08,8.25 4.66,7.93L6.89,10.16C6.15,10.5 5.44,10.91 4.8,11.4L6.6,13.8C7.38,13.22 8.26,12.77 9.2,12.47L11.75,15C10.5,15.07 9.34,15.5 8.4,16.2L12,21L14.46,17.73L17.74,21L19,19.72M12,3C9.85,3 7.8,3.38 5.9,4.07L8.29,6.47C9.5,6.16 10.72,6 12,6C15.38,6 18.5,7.11 21,9L22.8,6.6C19.79,4.34 16.06,3 12,3M12,9C11.62,9 11.25,9 10.88,9.05L14.07,12.25C15.29,12.53 16.43,13.07 17.4,13.8L19.2,11.4C17.2,9.89 14.7,9 12,9Z";const h={history:Oi,play:ji,pause:Ui,stop:ar,next:er,prev:tr,shuffle:Ji,repeat:Wi,repeatOne:Yi,speaker:mt,updown:dr,timer:lr,sleep:sr,volHigh:$s,volOff:xs,tune:cr,list:Ii,search:Ni,close:Pi,up:Ci,left:wi,right:ki,down:xi,radio:Ct,tv:Le,input:vs,note:Pt,playlist:bs,star:ir,more:Mi,check:$i,palette:ys,plus:Zi,offline:mr,trash:Ai,playNext:Bi,addToQueue:Gi,replace:nr,back:fi,album:fs,artist:gs,alert:gi,external:zi,drag:Si,eye:Vi,eyeOff:Ei,minus:qi,pencil:Fi,favoriteAdd:or,favoriteRemove:rr,home:Ri,refresh:Ki};function p(t,e=20){return zs`<svg class="icon" viewBox="0 0 24 24" width=${e} height=${e} aria-hidden="true"><path d=${t}></path></svg>`}const Kt=[["bath",Xi],["bed",vi],["kitchen",Zt],["dining",Zt],["office",Li],["study",yi],["tv",Le],["media",Le],["hobby",ys],["garage",bi],["garden",Di],["patio",ur],["pool",Qi],["gym",Hi],["kid",Qt],["nursery",Qt],["hall",_i],["living",at],["den",at],["family",at]];function Ne(t){if(!t)return mt;const e=Kt.find(([r])=>t.name.toLowerCase().includes(r));if(e)return e[1];const s=Kt.find(([r])=>(t.icon??"").toLowerCase().includes(r));if(s)return s[1];const i=(t.model??"").toLowerCase();return t.hasTvInput||["beam","arc","ray","playbar","playbase"].some(r=>i.includes(r))?Le:mt}function At(t){switch(t){case"radio":return Ct;case"tv":return Le;case"lineIn":return vs;default:return Pt}}function nt(t){switch(t){case"track":return Pt;case"album":return fs;case"artist":return gs;case"playlist":return bs;case"station":return Ct;case"folder":return Ti}}function ws(t,e){return e?xs:t<34?hr:t<67?pr:$s}const Oe=[[.2,.13,.3],[.32,.16,.28],[.45,.2,.22],[.14,.16,.34],[.28,.18,.36],[.52,.26,.2],[.08,.1,.22],[.16,.12,.26],[.3,.16,.18]],xe=new Map;function gr(t){let e=xe.get(t);return e||(e=fr(t),xe.set(t,e),xe.size>60&&xe.delete(xe.keys().next().value)),e}function fr(t){return new Promise(e=>{const s=new Image;s.crossOrigin="anonymous",s.referrerPolicy="no-referrer",s.decoding="async",s.onload=()=>{try{const r=document.createElement("canvas");r.width=r.height=24;const o=r.getContext("2d",{willReadFrequently:!0});if(!o)return e(null);o.drawImage(s,0,0,24,24);const a=o.getImageData(0,0,24,24).data,l=24/3;let c=[];for(let m=0;m<3;m++)for(let g=0;g<3;g++){let v=0,b=0,$=0;for(let _=m*l;_<(m+1)*l;_++)for(let O=g*l;O<(g+1)*l;O++){const st=(_*24+O)*4;v+=a[st],b+=a[st+1],$+=a[st+2]}const x=l*l*255;c.push(vr([v/x,b/x,$/x]))}const u=c.map(([m,g,v])=>{const b=Math.max(m,g,v),$=Math.min(m,g,v);return b===0?0:(b-$)/b});u.reduce((m,g)=>m+g,0)/u.length<.18&&(c=c.map((m,g)=>m.map((v,b)=>v*.45+Oe[g][b]*.55))),e(c)}catch{e(null)}},s.onerror=()=>e(null),s.src=t})}function vr([t,e,s]){const i=Math.max(t,e,s),r=Math.min(t,e,s),o=i,a=i===0?0:(i-r)/i;let l=0;i!==r&&(i===t?l=((e-s)/(i-r)+6)%6:i===e?l=(s-t)/(i-r)+2:l=(t-e)/(i-r)+4,l/=6);const c=Math.min(1,a*1.25+.05),u=Math.min(.62,Math.max(.16,o*.85)),m=g=>{const v=(g+l*6)%6;return u-u*c*Math.max(0,Math.min(v,4-v,1))};return[m(5),m(3),m(1)]}const lt=([t,e,s],i=1)=>`rgb(${Math.round(t*255)} ${Math.round(e*255)} ${Math.round(s*255)} / ${i})`;function gt(t){const e=[[0,0],[50,0],[100,0],[0,50],[50,50],[100,50],[0,100],[50,100],[100,100]];return[...t.map((i,r)=>`radial-gradient(circle at ${e[r][0]}% ${e[r][1]}%, ${lt(i)} 0%, ${lt(i,0)} 62%)`),lt(t[4])].join(", ")}const C=w`
  :host {
    --so-accent: var(--sonora-accent, #0a84ff);
    --so-text: rgba(255, 255, 255, 0.96);
    --so-secondary: rgba(255, 255, 255, 0.62);
    --so-tertiary: rgba(255, 255, 255, 0.38);
    --so-hairline: rgba(255, 255, 255, 0.12);
    --so-glass: var(--sonora-glass, rgba(40, 40, 48, 0.42));
    --so-glass-blur: var(--sonora-glass-blur, blur(28px) saturate(170%));
    --so-glass-strong: var(--sonora-glass-strong, rgba(34, 34, 42, 0.78));
    --so-fill: rgba(255, 255, 255, 0.08);
    --so-fill-hover: rgba(255, 255, 255, 0.14);
    --so-radius: 22px;
    --so-font: -apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Inter', 'Segoe UI', Roboto, 'Helvetica Neue', sans-serif;
    font-family: var(--so-font);
    color: var(--so-text);
    -webkit-font-smoothing: antialiased;
    -webkit-tap-highlight-color: transparent;
    box-sizing: border-box;
  }
  *,
  *::before,
  *::after {
    box-sizing: inherit;
  }
  .icon {
    fill: currentColor;
    flex: none;
    display: block;
  }
  button {
    font: inherit;
    color: inherit;
    background: none;
    border: none;
    padding: 0;
    margin: 0;
    cursor: pointer;
    -webkit-user-select: none;
    user-select: none;
  }
  button:disabled {
    cursor: default;
    opacity: 0.38;
  }
  button:focus-visible,
  input:focus-visible,
  select:focus-visible {
    outline: 2px solid var(--so-accent);
    outline-offset: 2px;
  }
  .glass {
    background: var(--so-glass);
    -webkit-backdrop-filter: var(--so-glass-blur);
    backdrop-filter: var(--so-glass-blur);
    border: 0.5px solid var(--so-hairline);
    box-shadow:
      inset 0 1px 0 rgba(255, 255, 255, 0.07),
      0 8px 30px rgba(0, 0, 0, 0.22);
  }
  /* Round glass button (bar buttons, transport). */
  .round {
    display: inline-grid;
    place-items: center;
    width: 32px;
    height: 32px;
    border-radius: 50%;
    background: var(--so-fill);
    border: 0.5px solid rgba(255, 255, 255, 0.1);
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.08);
    transition:
      background 0.15s,
      transform 0.15s,
      color 0.15s;
    flex: none;
  }
  .round:hover:not(:disabled) {
    background: var(--so-fill-hover);
  }
  .round:active:not(:disabled) {
    transform: scale(0.92);
  }
  .round.active {
    color: var(--so-accent);
    background: color-mix(in srgb, var(--so-accent) 24%, transparent);
  }
  .capsule {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    height: 30px;
    padding: 0 12px;
    border-radius: 999px;
    background: var(--so-fill);
    border: 0.5px solid rgba(255, 255, 255, 0.1);
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.08);
    font-size: 13px;
    font-weight: 500;
    white-space: nowrap;
    transition: background 0.15s;
  }
  .capsule:hover:not(:disabled) {
    background: var(--so-fill-hover);
  }
  .capsule.active {
    background: color-mix(in srgb, var(--so-accent) 26%, transparent);
  }
  .capsule.prominent {
    background: var(--so-accent);
    color: white;
    border-color: transparent;
  }
  .capsule.destructive {
    color: #ff6961;
  }
  .ellipsis {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    min-width: 0;
  }
  .secondary {
    color: var(--so-secondary);
  }
  .tertiary {
    color: var(--so-tertiary);
  }
  .caption {
    font-size: 12px;
  }
  .headline {
    font-size: 15px;
    font-weight: 600;
  }
  .title2 {
    font-size: 21px;
    font-weight: 700;
    letter-spacing: -0.01em;
  }
  .mono {
    font-variant-numeric: tabular-nums;
  }
  .section-label {
    font-size: 12px;
    font-weight: 600;
    color: var(--so-secondary);
    padding: 0 4px;
  }
  /* iOS-style switch */
  .switch {
    position: relative;
    width: 38px;
    height: 22px;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.18);
    transition: background 0.2s;
    flex: none;
  }
  .switch::after {
    content: '';
    position: absolute;
    top: 2px;
    left: 2px;
    width: 18px;
    height: 18px;
    border-radius: 50%;
    background: white;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.35);
    transition: transform 0.2s cubic-bezier(0.3, 1.4, 0.6, 1);
  }
  .switch[aria-checked='true'] {
    background: #30d158;
  }
  .switch[aria-checked='true']::after {
    transform: translateX(16px);
  }
  .row-toggle {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    width: 100%;
    min-height: 30px;
    font-size: 14px;
    text-align: left;
  }
  .scroll {
    overflow-y: auto;
    overscroll-behavior: contain;
    scrollbar-width: thin;
    scrollbar-color: rgba(255, 255, 255, 0.25) transparent;
  }
  .scroll::-webkit-scrollbar {
    width: 8px;
    height: 8px;
  }
  .scroll::-webkit-scrollbar-thumb {
    background: rgba(255, 255, 255, 0.2);
    border-radius: 8px;
    border: 2px solid transparent;
    background-clip: content-box;
  }
  .scroll::-webkit-scrollbar-track {
    background: transparent;
  }
  .divider {
    height: 0.5px;
    background: var(--so-hairline);
    margin: 2px 0;
  }
  @keyframes so-bars {
    0%,
    100% {
      transform: scaleY(0.35);
    }
    50% {
      transform: scaleY(1);
    }
  }
  /* Animated "now playing" bars. */
  .eq-bars {
    display: inline-flex;
    gap: 2px;
    align-items: flex-end;
    height: 12px;
  }
  .eq-bars i {
    width: 2.5px;
    height: 100%;
    border-radius: 2px;
    background: currentColor;
    transform-origin: bottom;
    transform: scaleY(0.4);
  }
  .eq-bars.on i {
    animation: so-bars 0.9s ease-in-out infinite;
  }
  .eq-bars.on i:nth-child(2) {
    animation-delay: -0.3s;
  }
  .eq-bars.on i:nth-child(3) {
    animation-delay: -0.6s;
  }
  @media (prefers-reduced-motion: reduce) {
    .eq-bars.on i {
      animation: none;
      transform: scaleY(0.7);
    }
  }
`;var yr=Object.defineProperty,br=Object.getOwnPropertyDescriptor,V=(t,e,s,i)=>{for(var r=i>1?void 0:i?br(e,s):e,o=t.length-1,a;o>=0;o--)(a=t[o])&&(r=(i?a(e,s,r):a(r))||r);return i&&r&&yr(e,s,r),r};let H=class extends S{constructor(){super(...arguments),this.value=0,this.min=0,this.max=100,this.step=1,this.disabled=!1,this.muted=!1,this.bipolar=!1,this.tapAction=!1,this.label="",this.thin=!1,this.dragging=!1,this.local=0,this.startX=0,this.moved=!1,this.pointerId=null,this.onDown=t=>{this.disabled||t.pointerType==="mouse"&&t.button!==0||(this.pointerId=t.pointerId,this.setPointerCapture(t.pointerId),this.startX=t.clientX,this.moved=!1,this.local=this.value,this.tapAction||this.begin(t.clientX),this.addEventListener("pointermove",this.onMove),this.addEventListener("pointerup",this.onUp),this.addEventListener("pointercancel",this.onUp),t.preventDefault())},this.onMove=t=>{if(t.pointerId===this.pointerId){if(!this.dragging){if(Math.abs(t.clientX-this.startX)<4)return;this.moved=!0,this.begin(t.clientX);return}this.moved=!0,this.update1(this.valueAt(t.clientX))}},this.onUp=t=>{if(t.pointerId!==this.pointerId)return;if(this.removeEventListener("pointermove",this.onMove),this.removeEventListener("pointerup",this.onUp),this.removeEventListener("pointercancel",this.onUp),this.pointerId=null,this.tapAction&&!this.dragging&&!this.moved){this.dispatchEvent(new CustomEvent("tap"));return}const e=this.local;this.dragging=!1,this.toggleAttribute("dragging",!1),this.value=e,this.dispatchEvent(new CustomEvent("change",{detail:e}))},this.onKey=t=>{const e=(this.max-this.min)/10;let s=this.value;if(t.key==="ArrowRight"||t.key==="ArrowUp")s+=this.step;else if(t.key==="ArrowLeft"||t.key==="ArrowDown")s-=this.step;else if(t.key==="PageUp")s+=e;else if(t.key==="PageDown")s-=e;else if(t.key==="Home")s=this.min;else if(t.key==="End")s=this.max;else if((t.key==="Enter"||t.key===" ")&&this.tapAction){t.preventDefault(),this.dispatchEvent(new CustomEvent("tap"));return}else return;t.preventDefault(),s=Math.min(this.max,Math.max(this.min,s)),this.value=s,this.dispatchEvent(new CustomEvent("input",{detail:s})),this.dispatchEvent(new CustomEvent("change",{detail:s}))}}connectedCallback(){super.connectedCallback(),this.hasAttribute("tabindex")||(this.tabIndex=0),this.setAttribute("role","slider"),this.addEventListener("pointerdown",this.onDown),this.addEventListener("keydown",this.onKey)}disconnectedCallback(){super.disconnectedCallback(),this.removeEventListener("pointerdown",this.onDown),this.removeEventListener("keydown",this.onKey)}get shown(){return this.dragging?this.local:this.value}valueAt(t){const e=this.getBoundingClientRect(),s=Math.min(1,Math.max(0,(t-e.left)/Math.max(1,e.width))),i=this.min+s*(this.max-this.min);return Math.round(i/this.step)*this.step}begin(t){this.dragging=!0,this.toggleAttribute("dragging",!0),this.update1(this.valueAt(t))}update1(t){t===this.local&&this.dragging||(this.local=t,this.dispatchEvent(new CustomEvent("input",{detail:t})))}render(){const t=this.max-this.min||1,e=Math.min(1,Math.max(0,(this.shown-this.min)/t));this.setAttribute("aria-valuenow",String(Math.round(this.shown))),this.setAttribute("aria-valuemin",String(this.min)),this.setAttribute("aria-valuemax",String(this.max)),this.label&&this.setAttribute("aria-label",this.label);let s;if(this.bipolar){const i=Math.min(e,.5),r=Math.max(e,.5);s=`left:${i*100}%;width:${(r-i)*100}%;min-width:0`}else s=`left:0;width:${e*100}%`;return n`<div class="track">
      ${this.bipolar?n`<div class="center"></div>`:""}
      <div class="fill" style=${s}></div>
    </div>`}};H.styles=w`
    :host {
      display: block;
      height: 22px;
      position: relative;
      touch-action: none;
      cursor: pointer;
      --tint: rgba(255, 255, 255, 0.92);
      --h: 7px;
    }
    :host([thin]) {
      --h: 4px;
      height: 14px;
    }
    :host(:hover) {
      --h: 9px;
    }
    :host([thin]:hover) {
      --h: 6px;
    }
    :host([dragging]) {
      --h: 12px;
    }
    :host([thin][dragging]) {
      --h: 8px;
    }
    :host([disabled]) {
      cursor: default;
      opacity: 0.4;
      pointer-events: none;
    }
    .track {
      position: absolute;
      left: 0;
      right: 0;
      top: 50%;
      height: var(--h);
      transform: translateY(-50%);
      border-radius: 999px;
      background: color-mix(in srgb, var(--tint) 17%, transparent);
      transition: height 0.22s cubic-bezier(0.3, 1.5, 0.6, 1);
      overflow: hidden;
    }
    .fill {
      position: absolute;
      top: 0;
      bottom: 0;
      border-radius: 999px;
      background: var(--tint);
      opacity: 0.85;
      min-width: var(--h);
    }
    :host([dragging]) .fill {
      opacity: 1;
    }
    :host([muted]) .fill {
      opacity: 0.4;
    }
    .center {
      position: absolute;
      left: 50%;
      top: 0;
      bottom: 0;
      width: 1px;
      background: rgba(255, 255, 255, 0.35);
    }
    :host(:focus-visible) {
      outline: none;
    }
    :host(:focus-visible) .track {
      box-shadow: 0 0 0 2px var(--so-accent, #0a84ff);
    }
  `;V([f({type:Number})],H.prototype,"value",2);V([f({type:Number})],H.prototype,"min",2);V([f({type:Number})],H.prototype,"max",2);V([f({type:Number})],H.prototype,"step",2);V([f({type:Boolean,reflect:!0})],H.prototype,"disabled",2);V([f({type:Boolean,reflect:!0})],H.prototype,"muted",2);V([f({type:Boolean})],H.prototype,"bipolar",2);V([f({type:Boolean,attribute:"tap-action"})],H.prototype,"tapAction",2);V([f()],H.prototype,"label",2);V([f({type:Boolean,reflect:!0})],H.prototype,"thin",2);V([y()],H.prototype,"dragging",2);V([y()],H.prototype,"local",2);H=V([k("so-slider")],H);var $r=Object.defineProperty,xr=Object.getOwnPropertyDescriptor,ks=(t,e,s,i)=>{for(var r=i>1?void 0:i?xr(e,s):e,o=t.length-1,a;o>=0;o--)(a=t[o])&&(r=(i?a(e,s,r):a(r))||r);return i&&r&&$r(e,s,r),r};const qe={background:"artwork",dim:.2,glass:"frosted",accent:""},Q=t=>{const e=parseInt(t.replace("#",""),16);return[(e>>16&255)/255,(e>>8&255)/255,(e&255)/255]},Lt=[{id:"artwork",title:"Artwork"},{id:"blurred",title:"Blurred Artwork"},{id:"midnight",title:"Midnight",palette:["#1B1A4A","#2A1F63","#3A2470","#141B45","#25205A","#3B2A6E","#0B0F2A","#14163A","#21194A"].map(Q)},{id:"aurora",title:"Aurora",palette:["#0E3B43","#16514F","#2B3F6B","#103A3A","#1F6152","#3B2D6B","#081F26","#0E2B33","#1B1D44"].map(Q)},{id:"ocean",title:"Ocean",palette:["#0B3558","#0F4C75","#1B5E8C","#0A2E4D","#12507A","#1E6FA0","#061C33","#0A2944","#0F3A5E"].map(Q)},{id:"sunset",title:"Sunset",palette:["#5A1D4A","#7A2648","#8C3A3A","#41184A","#6A2252","#8A4A3A","#24102E","#3A1438","#4E1E36"].map(Q)},{id:"forest",title:"Forest",palette:["#123A2A","#1C4D33","#2A5A3A","#0F3226","#1A4532","#2F5E44","#08201A","#0E2A20","#16362A"].map(Q)},{id:"graphite",title:"Graphite",palette:["#2C2D33","#34353C","#3C3D45","#25262C","#2E2F36","#383940","#18191D","#1F2025","#26272D"].map(Q)},{id:"black",title:"Pure Black"}],Wt=[{name:"Blue",hex:"#0A84FF"},{name:"Indigo",hex:"#5E5CE6"},{name:"Purple",hex:"#BF5AF2"},{name:"Pink",hex:"#FF375F"},{name:"Red",hex:"#FF453A"},{name:"Mint",hex:"#63E6BE"},{name:"Green",hex:"#30D158"},{name:"Teal",hex:"#40C8E0"},{name:"Graphite",hex:"#8E8E93"}],wr=t=>Lt.find(e=>e.id===t)?.palette;function ct(t,e=qe){const s={...e};return t&&(t.background&&Lt.some(i=>i.id===t.background)&&(s.background=t.background),typeof t.dim=="number"&&isFinite(t.dim)&&(s.dim=Math.max(0,Math.min(.7,t.dim))),(t.glass==="frosted"||t.glass==="clear")&&(s.glass=t.glass),typeof t.accent=="string"&&(s.accent=t.accent)),s}function kr(t){const e=t.glass==="clear";return{"--sonora-accent":t.accent||null,"--sonora-glass":e?"rgba(40, 40, 48, 0.16)":null,"--sonora-glass-blur":e?"blur(10px) saturate(150%)":null,"--sonora-glass-strong":e?"rgba(34, 34, 42, 0.55)":null,"--sonora-pop":e?"rgba(36, 36, 44, 0.62)":null}}const Cr=["#5A2A4A","#7A3348","#9A4A3A","#3A2A5A","#6A3352","#8A5A3A","#1A1430","#2A1A38","#3E1E36"].map(Q);function Pr(t){return t.id==="black"?"#000":gt(t.palette??Cr)}let ze=class extends S{constructor(){super(...arguments),this.value=qe}set(t){this.value={...this.value,...t},this.dispatchEvent(new CustomEvent("appearance-change",{detail:this.value,bubbles:!0,composed:!0}))}render(){const t=this.value,e=t.accent.toUpperCase(),s=!e||Wt.some(i=>i.hex===e);return n`
      <div class="section-label">Background</div>
      <div class="grid" role="radiogroup" aria-label="Background">
        ${Lt.map(i=>n`<button class="bd" role="radio" aria-checked=${t.background===i.id} title=${i.title} @click=${()=>this.set({background:i.id})}>
              <div class="sw ${i.id==="blurred"?"blur":""}" style="background:${Pr(i)}">
                ${i.id==="artwork"?p(h.note,18):i.id==="blurred"?p(h.album,18):""}
              </div>
              <span class="ellipsis">${i.title}</span>
            </button>`)}
      </div>
      <div class="divider"></div>
      <div class="row">
        <span class="label">Dim</span>
        <so-slider
          min="0"
          max="70"
          .value=${Math.round(t.dim*100)}
          label="Dim background"
          @input=${i=>this.set({dim:i.detail/100})}
        ></so-slider>
        <span class="val">${Math.round(t.dim*100)}%</span>
      </div>
      <div class="row">
        <span class="label">Glass</span>
        <div class="seg" role="radiogroup" aria-label="Glass">
          <button role="radio" aria-checked=${t.glass==="frosted"} @click=${()=>this.set({glass:"frosted"})}>Frosted</button>
          <button role="radio" aria-checked=${t.glass==="clear"} @click=${()=>this.set({glass:"clear"})}>Clear</button>
        </div>
      </div>
      <div class="divider"></div>
      <div class="section-label">Accent Color</div>
      <div class="row">
        <div class="accents" role="radiogroup" aria-label="Accent color">
          ${Wt.map((i,r)=>n`<button
                class="dot"
                role="radio"
                title=${i.name}
                aria-checked=${r===0&&!e||e===i.hex}
                style="background:${i.hex};color:${i.hex}"
                @click=${()=>this.set({accent:r===0?"":i.hex})}
              ></button>`)}
          <label class="dot custom" title="Custom color" aria-checked=${!s} style=${s?"":`color:${t.accent}`}>
            <input type="color" .value=${s?"#0a84ff":t.accent} @input=${i=>this.set({accent:i.target.value})} />
          </label>
        </div>
      </div>
      <button class="capsule" style="align-self:center" @click=${()=>this.set({...qe})}>Reset to Default</button>
    `}};ze.styles=[C,w`
      :host {
        display: flex;
        flex-direction: column;
        gap: 14px;
        padding: 16px;
      }
      .grid {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 10px 8px;
      }
      .bd {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 5px;
        font-size: 11px;
        color: var(--so-secondary);
        min-width: 0;
      }
      .bd .sw {
        position: relative;
        width: 100%;
        aspect-ratio: 1.6;
        border-radius: 10px;
        overflow: hidden;
        box-shadow: inset 0 0 0 0.5px rgba(255, 255, 255, 0.16);
        display: grid;
        place-items: center;
        color: rgba(255, 255, 255, 0.8);
        transition: box-shadow 0.15s;
      }
      .bd .sw.blur {
        filter: saturate(1.2);
      }
      .bd .sw.blur svg {
        filter: blur(0.6px);
      }
      .bd[aria-checked='true'] {
        color: var(--so-text);
      }
      .bd[aria-checked='true'] .sw {
        box-shadow:
          0 0 0 2px var(--so-accent),
          inset 0 0 0 0.5px rgba(255, 255, 255, 0.16);
      }
      .bd span {
        max-width: 100%;
      }
      .row {
        display: flex;
        align-items: center;
        gap: 12px;
      }
      .row > .label {
        font-size: 13px;
        flex: none;
        width: 52px;
      }
      .row so-slider {
        flex: 1;
      }
      .row .val {
        font-size: 12px;
        color: var(--so-secondary);
        width: 34px;
        text-align: right;
        font-variant-numeric: tabular-nums;
      }
      .seg {
        flex: 1;
        display: grid;
        grid-template-columns: 1fr 1fr;
        padding: 2px;
        border-radius: 9px;
        background: rgba(255, 255, 255, 0.08);
      }
      .seg button {
        height: 26px;
        border-radius: 7px;
        font-size: 13px;
        font-weight: 500;
        color: var(--so-secondary);
      }
      .seg button[aria-checked='true'] {
        background: rgba(255, 255, 255, 0.18);
        color: var(--so-text);
        box-shadow: 0 1px 4px rgba(0, 0, 0, 0.25);
      }
      .accents {
        flex: 1;
        display: flex;
        flex-wrap: wrap;
        justify-content: space-between;
        gap: 6px;
        padding: 0 3px;
      }
      .dot {
        width: 22px;
        height: 22px;
        border-radius: 50%;
        display: grid;
        place-items: center;
        color: white;
        box-shadow: inset 0 0 0 0.5px rgba(255, 255, 255, 0.25);
        transition: transform 0.12s;
      }
      .dot:hover {
        transform: scale(1.1);
      }
      .dot[aria-checked='true'] {
        box-shadow:
          0 0 0 2px rgba(18, 18, 24, 0.9),
          0 0 0 3.5px currentColor;
      }
      .dot.custom {
        position: relative;
        overflow: hidden;
        background: conic-gradient(#ff453a, #ffd60a, #30d158, #40c8e0, #0a84ff, #bf5af2, #ff375f, #ff453a);
      }
      .dot.custom input {
        position: absolute;
        inset: -6px;
        opacity: 0;
        cursor: pointer;
      }
    `];ks([f({attribute:!1})],ze.prototype,"value",2);ze=ks([k("so-appearance")],ze);var Ar=Object.defineProperty,Lr=(t,e,s,i)=>{for(var r=void 0,o=t.length-1,a;o>=0;o--)(a=t[o])&&(r=a(e,s,r)||r);return r&&Ar(e,s,r),r};class M extends S{static{this.styles=[C]}constructor(){super(),new hs(this,()=>this.store)}openPopover(e,s){this.dispatchEvent(new CustomEvent("so-popover",{detail:{request:e,anchor:s},bubbles:!0,composed:!0}))}closePopover(){this.dispatchEvent(new CustomEvent("so-popover-close",{bubbles:!0,composed:!0}))}get src(){return this.store.source}}Lr([f({attribute:!1})],M.prototype,"store");var _r=Object.defineProperty,Mr=Object.getOwnPropertyDescriptor,se=(t,e,s,i)=>{for(var r=i>1?void 0:i?Mr(e,s):e,o=t.length-1,a;o>=0;o--)(a=t[o])&&(r=(i?a(e,s,r):a(r))||r);return i&&r&&_r(e,s,r),r};function Yt(t,e,s){const i=r=>{const o=(r+t*6)%6;return s-s*e*Math.max(0,Math.min(o,4-o,1))};return`rgb(${Math.round(i(5)*255)} ${Math.round(i(3)*255)} ${Math.round(i(1)*255)})`}function Sr(t){let e=7;for(const s of t)e=Math.imul(e,31)+(s.codePointAt(0)??0)>>>0;return e%360/360}function Hr(t){const e=Sr(t);return`linear-gradient(135deg, ${Yt(e,.55,.62)}, ${Yt((e+.09)%1,.7,.32)})`}let N=class extends S{constructor(){super(...arguments),this.icon=h.note,this.radius=12,this.loaded=!1,this.failed=!1}willUpdate(t){t.has("url")&&(this.loaded=!1,this.failed=!1)}render(){const t=this.url&&!this.failed,e=this.seed&&!this.loaded?`background:${Hr(this.seed)}`:"";return n`<div class="frame ${this.seed?"seeded":""}" style="--r:${this.radius}px;${e}">
      ${this.loaded?d:n`<svg class="ph" viewBox="0 0 24 24"><path d=${this.icon}></path></svg>`}
      ${t?n`<img
            src=${this.url}
            alt=""
            loading="lazy"
            decoding="async"
            referrerpolicy="no-referrer"
            class=${this.loaded?"on":""}
            @load=${()=>this.loaded=!0}
            @error=${()=>this.failed=!0}
          />`:d}
    </div>`}};N.styles=w`
    :host {
      display: block;
      position: relative;
      aspect-ratio: 1;
      flex: none;
    }
    .frame {
      position: absolute;
      inset: 0;
      overflow: hidden;
      border-radius: var(--r);
      background: linear-gradient(135deg, rgba(255, 255, 255, 0.16), rgba(255, 255, 255, 0.05));
      display: grid;
      place-items: center;
      color: rgba(255, 255, 255, 0.55);
    }
    .frame.seeded {
      color: rgba(255, 255, 255, 0.92);
    }
    .frame::after {
      content: '';
      position: absolute;
      inset: 0;
      border-radius: inherit;
      box-shadow: inset 0 0 0 0.5px rgba(255, 255, 255, 0.14);
      pointer-events: none;
    }
    .ph {
      width: 32%;
      height: 32%;
      fill: currentColor;
    }
    img {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
      opacity: 0;
      transition: opacity 0.35s ease;
    }
    img.on {
      opacity: 1;
    }
  `;se([f()],N.prototype,"url",2);se([f()],N.prototype,"seed",2);se([f()],N.prototype,"icon",2);se([f({type:Number})],N.prototype,"radius",2);se([y()],N.prototype,"loaded",2);se([y()],N.prototype,"failed",2);N=se([k("so-artwork")],N);var Er=Object.defineProperty,Vr=Object.getOwnPropertyDescriptor,T=(t,e,s,i)=>{for(var r=i>1?void 0:i?Vr(e,s):e,o=t.length-1,a;o>=0;o--)(a=t[o])&&(r=(i?a(e,s,r):a(r))||r);return i&&r&&Er(e,s,r),r};let ae=class extends M{constructor(){super(...arguments),this.modes=!1,this.large=!1}render(){const t=this.group,e=this.store,s=te(t),i=t.source==="queue";return n`
      ${this.modes?n`<button class="round mode ${t.shuffle?"active":""}" ?disabled=${!i} title="Shuffle" aria-pressed=${t.shuffle} @click=${()=>e.toggleShuffle(t)}>
            ${p(h.shuffle,17)}
          </button>`:d}
      <button class="round skip" ?disabled=${!(t.canSkip||t.canSeek)} title="Previous" @click=${()=>e.previous(t)}>${p(h.prev,this.large?24:20)}</button>
      <button class="round main" title=${s?"Pause":"Play"} @click=${()=>e.togglePlayPause(t)}>
        ${p(s?Ze(t)&&t.source!=="queue"?h.stop:h.pause:h.play,this.large?32:26)}
      </button>
      <button class="round skip" ?disabled=${!t.canSkip} title="Next" @click=${()=>e.next(t)}>${p(h.next,this.large?24:20)}</button>
      ${this.modes?n`<button
            class="round mode ${t.repeat!=="off"?"active":""}"
            ?disabled=${!i}
            title=${t.repeat==="one"?"Repeat one":t.repeat==="all"?"Repeat all":"Repeat"}
            @click=${()=>e.cycleRepeat(t)}
          >
            ${p(t.repeat==="one"?h.repeatOne:h.repeat,17)}
          </button>`:d}
    `}};ae.styles=[C,w`
      :host {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 10px;
      }
      .skip {
        width: 36px;
        height: 36px;
      }
      .main {
        width: 46px;
        height: 46px;
        background: rgba(255, 255, 255, 0.2);
      }
      .mode {
        width: 30px;
        height: 30px;
        color: rgba(255, 255, 255, 0.75);
      }
      .mode.active {
        color: var(--so-accent);
      }
      :host([large]) {
        gap: 16px;
      }
      :host([large]) .skip {
        width: 46px;
        height: 46px;
      }
      :host([large]) .main {
        width: 64px;
        height: 64px;
      }
    `];T([f({attribute:!1})],ae.prototype,"group",2);T([f({type:Boolean})],ae.prototype,"modes",2);T([f({type:Boolean})],ae.prototype,"large",2);ae=T([k("so-transport")],ae);class Ke extends M{connectedCallback(){super.connectedCallback(),this.timer=window.setInterval(()=>{this.group?.playback==="playing"&&this.requestUpdate()},500)}disconnectedCallback(){super.disconnectedCallback(),clearInterval(this.timer)}}T([f({attribute:!1})],Ke.prototype,"group",2);const Cs=t=>n`<span class="live ${t?"on":""}">${p(h.radio,13)} LIVE</span>`,Ps=w`
  .live {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.04em;
    padding: 2px 9px;
    border-radius: 999px;
    background: rgba(255, 69, 58, 0.3);
    border: 0.5px solid rgba(255, 120, 110, 0.3);
  }
  .live.on .icon {
    animation: pulse 1.6s ease-in-out infinite;
  }
  @keyframes pulse {
    50% {
      opacity: 0.45;
    }
  }
`;let Ue=class extends Ke{constructor(){super(...arguments),this.drag=null}render(){const t=this.group,e=t.track?.durationSecs??0;if(!t.track)return d;if(Ze(t)||e<=0)return Cs(te(t));const s=this.drag??Qe(t);return n`<span class="t l">${E(s)}</span>
      <so-slider
        label="Position"
        .value=${s}
        .max=${e}
        ?disabled=${!t.canSeek}
        @input=${i=>this.drag=i.detail}
        @change=${i=>{this.store.seek(t,i.detail),this.drag=null}}
      ></so-slider>
      <span class="t">-${E(e-s)}</span>`}};Ue.styles=[C,Ps,w`
      :host {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 10px;
        height: 22px;
        font-size: 11px;
        color: var(--so-secondary);
        font-variant-numeric: tabular-nums;
      }
      .t {
        width: 44px;
        flex: none;
      }
      .l {
        text-align: right;
      }
      so-slider {
        flex: 1;
      }
    `];T([y()],Ue.prototype,"drag",2);Ue=T([k("so-inline-scrubber")],Ue);let ft=class extends Ke{render(){const t=this.group,e=t.track?.durationSecs??0;if(Ze(t)||e<=0)return d;const s=Qe(t);return n`<so-slider
      thin
      label="Position"
      title="${E(s)} of ${E(e)}"
      .value=${s}
      .max=${e}
      ?disabled=${!t.canSeek}
      @change=${i=>this.store.seek(t,i.detail)}
    ></so-slider>`}};ft.styles=[C,w`
      :host {
        display: block;
        height: 14px;
      }
    `];ft=T([k("so-progress-line")],ft);let Fe=class extends Ke{constructor(){super(...arguments),this.drag=null}render(){const t=this.group,e=t.track?.durationSecs??0;if(!t.track)return d;if(Ze(t)||e<=0)return n`<div class="center">${Cs(te(t))}</div>`;const s=this.drag??Qe(t);return n`<so-slider
        label="Position"
        .value=${s}
        .max=${e}
        ?disabled=${!t.canSeek}
        @input=${i=>this.drag=i.detail}
        @change=${i=>{this.store.seek(t,i.detail),this.drag=null}}
      ></so-slider>
      <div class="times"><span>${E(s)}</span><span>-${E(e-s)}</span></div>`}};Fe.styles=[C,Ps,w`
      :host {
        display: block;
      }
      .times {
        display: flex;
        justify-content: space-between;
        font-size: 11px;
        color: var(--so-secondary);
        font-variant-numeric: tabular-nums;
      }
      .center {
        display: flex;
        justify-content: center;
        padding: 8px 0;
      }
    `];T([y()],Fe.prototype,"drag",2);Fe=T([k("so-scrubber")],Fe);let _e=class extends M{constructor(){super(...arguments),this.drag=null}render(){const t=this.group,e=this.drag??t.volume;return n`<button class="mute" title=${t.muted?"Unmute":"Mute"} @click=${()=>this.store.toggleGroupMute(t)}>
        ${p(ws(e,t.muted),19)}
      </button>
      <so-slider
        label="Volume"
        title="Drag to change the volume · click for each room"
        tap-action
        .value=${t.volume}
        ?muted=${t.muted}
        @input=${s=>{this.drag=s.detail,this.store.setGroupVolume(t,s.detail)}}
        @change=${s=>{this.store.setGroupVolume(t,s.detail),this.drag=null}}
        @tap=${s=>this.openPopover({kind:"volumes"},s.currentTarget)}
      ></so-slider>
      <span class="num">${Math.round(e)}</span>`}};_e.styles=[C,w`
      :host {
        display: flex;
        align-items: center;
        gap: 10px;
        min-width: 0;
      }
      .mute {
        width: 26px;
        height: 26px;
        display: grid;
        place-items: center;
        border-radius: 50%;
        flex: none;
      }
      .mute:hover {
        background: var(--so-fill);
      }
      so-slider {
        flex: 1;
        min-width: 60px;
      }
      .num {
        width: 26px;
        text-align: right;
        font-size: 13px;
        color: var(--so-secondary);
        font-variant-numeric: tabular-nums;
        flex: none;
      }
    `];T([f({attribute:!1})],_e.prototype,"group",2);T([y()],_e.prototype,"drag",2);_e=T([k("so-group-volume")],_e);var Tr=Object.defineProperty,Ir=Object.getOwnPropertyDescriptor,We=(t,e,s,i)=>{for(var r=i>1?void 0:i?Ir(e,s):e,o=t.length-1,a;o>=0;o--)(a=t[o])&&(r=(i?a(e,s,r):a(r))||r);return i&&r&&Tr(e,s,r),r};let ne=class extends M{constructor(){super(...arguments),this.width=1200,this.expanded=!1,this.open=null}toggle(t,e){this.open===t?this.closePopover():this.openPopover({kind:t},e.currentTarget)}nowPlaying(t){const e=t.track,s=e?.artist??e?.station;return n`<button
        class="art"
        title=${this.expanded?"Hide Now Playing":"Show Now Playing"}
        aria-expanded=${this.expanded}
        @click=${()=>this.dispatchEvent(new CustomEvent("toggle-expanded",{bubbles:!0,composed:!0}))}
      >
        <so-artwork .url=${this.src.artUrl(e?.artUrl)} .icon=${At(t.source)} .seed=${e?.station??e?.title} radius="10"></so-artwork>
        <span class="chev">${p(this.expanded?h.down:h.up,14)}</span>
      </button>
      <div class="meta">
        <div class="title ellipsis">${e?.title||"Nothing Playing"}</div>
        ${s&&s!==e?.title?n`<div class="sub ellipsis">${s}</div>`:d}
        ${t.playingFrom?n`<div class="from ellipsis" title="Playing from ${t.playingFrom.kind} ${t.playingFrom.title}">${t.playingFrom.kind} · ${t.playingFrom.title}</div>`:d}
      </div>`}roomsPill(t,e){const s=this.width>=1050?24:14,i=t.name.length>s?t.name.slice(0,s-1)+"…":t.name;return n`<button
      class="capsule pill ${this.open==="rooms"?"active":""}"
      title="Choose rooms"
      aria-label="Rooms: ${t.name}"
      @click=${r=>this.toggle("rooms",r)}
    >
      ${p(Ne(this.store.coordinator(t)),15)} ${e?n`<span class="name">${i}</span>`:d}
      <span class="chevs">${p(h.updown,14)}</span>
    </button>`}clockButton(t){const e=this.store.sleepRemaining(t),s=this.open==="clock"||e!=null;return n`<button
      class="round ${s?"active":""}"
      title=${e!=null?`Sleep in ${E(e)}`:"Sleep timer & alarms"}
      @click=${i=>this.toggle("clock",i)}
    >
      ${p(e!=null?h.sleep:h.timer,18)}
    </button>`}volumeButton(t){return n`<button class="round ${this.open==="volumes"?"active":""}" title="Volume" @click=${e=>this.toggleVolumes(e)}>
      ${p(ws(t.volume,t.muted),18)}
    </button>`}toggleVolumes(t){this.open==="volumes"?this.closePopover():this.openPopover({kind:"volumes",showGroupVolume:!0},t.currentTarget)}render(){const t=this.store.selectedGroup;if(!t)return d;const e=this.width;if(e<560)return n`<div class="bar glass phone">
        <so-progress-line class="progress" .store=${this.store} .group=${t}></so-progress-line>
        <div class="top">
          ${this.nowPlaying(t)}
          ${this.roomsPill(t,!1)}
        </div>
        <div class="row">
          <div class="lside">${this.clockButton(t)}</div>
          <so-transport .store=${this.store} .group=${t}></so-transport>
          <div class="right">${this.volumeButton(t)}</div>
        </div>
      </div>`;const s=e>=1050;return n`<div class="bar glass ${s?"wide":"compact"}">
      ${s?d:n`<so-progress-line class="progress" .store=${this.store} .group=${t}></so-progress-line>`}
      <div class="row">
        <div class="left">${this.nowPlaying(t)}</div>
        <div class="center">
          ${s?n`<so-transport .store=${this.store} .group=${t} modes></so-transport>
                <so-inline-scrubber .store=${this.store} .group=${t}></so-inline-scrubber>`:n`<so-transport .store=${this.store} .group=${t}></so-transport>`}
        </div>
        <div class="right">
          ${this.roomsPill(t,e>=760)} ${this.clockButton(t)}
          ${s?n`<so-group-volume .store=${this.store} .group=${t}></so-group-volume>`:this.volumeButton(t)}
        </div>
      </div>
    </div>`}};ne.styles=[C,w`
      :host {
        display: block;
      }
      .bar {
        position: relative;
        border-radius: var(--so-radius);
        padding: 0 14px;
        transition: background 0.3s;
      }
      .row {
        display: grid;
        grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
        align-items: center;
        column-gap: 14px;
        height: 96px;
      }
      .wide .row {
        grid-template-columns: minmax(0, 1fr) 460px minmax(0, 1fr);
      }
      .center {
        display: flex;
        flex-direction: column;
        align-items: stretch;
        gap: 4px;
      }
      .left {
        display: flex;
        align-items: center;
        gap: 12px;
        min-width: 0;
      }
      .right {
        display: flex;
        align-items: center;
        justify-content: flex-end;
        gap: 8px;
        min-width: 0;
      }
      .art {
        position: relative;
        width: 60px;
        height: 60px;
        flex: none;
        border-radius: 10px;
        box-shadow: 0 3px 12px rgba(0, 0, 0, 0.3);
      }
      .art so-artwork {
        width: 100%;
        height: 100%;
      }
      .art .chev {
        position: absolute;
        top: 3px;
        right: 3px;
        width: 20px;
        height: 20px;
        border-radius: 50%;
        display: grid;
        place-items: center;
        background: rgba(30, 30, 36, 0.6);
        backdrop-filter: blur(8px);
        opacity: 0;
        transition: opacity 0.15s;
      }
      .art:hover .chev,
      .art:focus-visible .chev {
        opacity: 1;
      }
      .meta {
        min-width: 0;
        display: flex;
        flex-direction: column;
        gap: 2px;
      }
      .title {
        font-size: 15px;
        font-weight: 600;
      }
      .sub {
        font-size: 13px;
        color: var(--so-secondary);
      }
      .from {
        font-size: 11px;
        color: var(--so-secondary);
        opacity: 0.8;
      }
      .pill {
        max-width: 100%;
        flex: 0 1 auto;
        min-width: 0;
      }
      .pill .name {
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .pill .chevs {
        color: var(--so-secondary);
      }
      so-group-volume {
        width: 180px;
        flex: none;
        margin-left: 4px;
      }
      .progress {
        position: absolute;
        left: 18px;
        right: 18px;
        top: 3px;
      }
      /* ---- phone */
      .phone {
        padding: 10px 14px 12px;
      }
      .phone .top {
        display: flex;
        align-items: center;
        gap: 12px;
        min-width: 0;
        padding-top: 6px;
      }
      .phone .art {
        width: 50px;
        height: 50px;
      }
      .phone .meta {
        flex: 1;
      }
      .phone .row {
        height: auto;
        margin-top: 10px;
        grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
      }
      .phone .lside {
        display: flex;
        gap: 8px;
      }
      .phone .progress {
        left: 22px;
        right: 22px;
        top: 0;
      }
      .sleep-badge {
        font-size: 10px;
        font-weight: 600;
        margin-left: 2px;
      }
    `];We([f({type:Number})],ne.prototype,"width",2);We([f({type:Boolean})],ne.prototype,"expanded",2);We([f({type:String})],ne.prototype,"open",2);ne=We([k("so-player-bar")],ne);var Or=Object.defineProperty,Rr=Object.getOwnPropertyDescriptor,As=(t,e,s,i)=>{for(var r=i>1?void 0:i?Rr(e,s):e,o=t.length-1,a;o>=0;o--)(a=t[o])&&(r=(i?a(e,s,r):a(r))||r);return i&&r&&Or(e,s,r),r};let je=class extends M{constructor(){super(...arguments),this.pending={},this.lastMembers=""}willUpdate(t){const e=this.store.groups.map(s=>s.memberIds.join(",")).join("|");e!==this.lastMembers&&(this.lastMembers=e,this.pending={})}toggle(t,e,s){this.pending={...this.pending,[t.id]:s},s?this.store.join(t.id,e):this.store.remove(t,e)}row(t,e){const s=e.memberIds.includes(t.id),i=s?void 0:this.store.groups.find(a=>a.memberIds.includes(t.id)),r=this.pending[t.id]??s,o=s&&e.memberIds.length===1;return n`<div class="row">
      <label class=${o?"disabled":""} title=${o?`${t.name} is the only room playing this`:""}>
        <input type="checkbox" .checked=${r} ?disabled=${o} @change=${a=>this.toggle(t,e,a.target.checked)} />
        <span class="check ${r?"on":""} ${t.id in this.pending?"pending":""}" style=${o?"opacity:.5":""}>${r?p(h.check,14):d}</span>
        <span class="ri">${p(Ne(t),18)}</span>
        <span class="names">
          <span class="name ellipsis">${t.name}</span>
          ${i&&te(i)?n`<span class="caption secondary ellipsis">${Ut(i)}</span>`:d}
        </span>
      </label>
      ${i?n`<button
            class="capsule switch-btn"
            title="Control ${i.name} instead"
            @click=${()=>{this.store.select(i),this.closePopover()}}
          >
            Switch
          </button>`:d}
    </div>`}render(){const t=this.store.selectedGroup;if(!t)return d;const e=this.store;return n`
      <div class="current">
        <so-artwork .url=${this.src.artUrl(t.track?.artUrl)} .icon=${t.track?At(t.source):Ne(e.coordinator(t))} radius="9"></so-artwork>
        <div class="meta">
          <div class="headline ellipsis">${t.name}</div>
          <div class="secondary ellipsis" style="font-size:13px">${Ut(t)}</div>
        </div>
      </div>
      <div class="section-label">Play in</div>
      <div class="list">
        ${e.players.map(s=>this.row(s,t))}
        ${e.household.offline.map(s=>n`<div class="offline"><span class="ri tertiary">${p(h.offline,18)}</span>${s.name}<span class="caption tertiary">Not responding</span></div>`)}
      </div>
      <div class="divider"></div>
      <div class="actions">
        <button class="capsule" ?disabled=${t.memberIds.length===e.players.length} @click=${()=>e.groupAll(t)}>Select All</button>
        <button class="capsule" ?disabled=${t.memberIds.length<2} @click=${()=>e.ungroupAll(t)}>Ungroup</button>
        <span class="spacer"></span>
        <button class="capsule" ?disabled=${!e.isAnythingPlaying} @click=${()=>e.pauseAll()}>Pause All</button>
      </div>
    `}};je.styles=[C,w`
      :host {
        display: flex;
        flex-direction: column;
        gap: 12px;
        padding: 14px;
      }
      .current {
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 12px;
        border-radius: 14px;
        background: color-mix(in srgb, var(--so-accent) 16%, transparent);
      }
      .current so-artwork {
        width: 44px;
      }
      .current .meta {
        min-width: 0;
        flex: 1;
      }
      .list {
        display: flex;
        flex-direction: column;
        gap: 2px;
      }
      .row {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 5px 6px;
        border-radius: 9px;
        min-height: 38px;
      }
      .row:hover {
        background: rgba(255, 255, 255, 0.06);
      }
      label {
        display: flex;
        align-items: center;
        gap: 10px;
        flex: 1;
        min-width: 0;
        cursor: pointer;
      }
      label.disabled {
        cursor: default;
      }
      .check {
        width: 20px;
        height: 20px;
        border-radius: 6px;
        border: 1.5px solid rgba(255, 255, 255, 0.35);
        display: grid;
        place-items: center;
        flex: none;
        transition:
          background 0.15s,
          border-color 0.15s;
      }
      .check.on {
        background: var(--so-accent);
        border-color: var(--so-accent);
        color: white;
      }
      .check.pending {
        opacity: 0.6;
      }
      input {
        position: absolute;
        opacity: 0;
        pointer-events: none;
      }
      .ri {
        color: var(--so-secondary);
        width: 20px;
        display: grid;
        place-items: center;
        flex: none;
      }
      .name {
        font-size: 14px;
      }
      .names {
        min-width: 0;
        display: flex;
        flex-direction: column;
      }
      .switch-btn {
        height: 26px;
        padding: 0 11px;
        font-size: 12px;
      }
      .offline {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 4px 6px;
        font-size: 14px;
        color: var(--so-secondary);
      }
      .actions {
        display: flex;
        gap: 8px;
        flex-wrap: wrap;
      }
      .actions .spacer {
        flex: 1;
      }
      .actions .capsule {
        height: 28px;
        font-size: 12.5px;
      }
    `];As([y()],je.prototype,"pending",2);je=As([k("so-rooms")],je);var Dr=Object.defineProperty,Nr=Object.getOwnPropertyDescriptor,Ye=(t,e,s,i)=>{for(var r=i>1?void 0:i?Nr(e,s):e,o=t.length-1,a;o>=0;o--)(a=t[o])&&(r=(i?a(e,s,r):a(r))||r);return i&&r&&Dr(e,s,r),r};let le=class extends M{constructor(){super(...arguments),this.showGroupVolume=!1,this.expanded=null,this.drags={}}eqPanel(t){const e=this.store,s=this.drags[`${t.id}:bass`]??t.bass,i=this.drags[`${t.id}:treble`]??t.treble,r=(a,l,c)=>n`<div class="eqrow">
      <span>${l}</span>
      <so-slider
        bipolar
        label=${l}
        min="-10"
        max="10"
        .value=${c}
        @input=${u=>this.drags={...this.drags,[`${t.id}:${a}`]:u.detail}}
        @change=${u=>{e.setEq(t,a==="bass"?{bass:u.detail}:{treble:u.detail});const m={...this.drags};delete m[`${t.id}:${a}`],this.drags=m}}
      ></so-slider>
      <span class="num">${c>0?`+${c}`:c}</span>
    </div>`,o=(a,l,c)=>n`<button class="row-toggle" role="switch" aria-checked=${l} @click=${()=>c(!l)}>
        <span>${a}</span><span class="switch" aria-checked=${l}></span>
      </button>`;return n`<div class="eq">
      ${t.hasBass===!1?d:r("bass","Bass",s)} ${t.hasTreble===!1?d:r("treble","Treble",i)}
      ${t.hasLoudness===!1?d:o("Loudness",t.loudness,a=>e.setEq(t,{loudness:a}))}
      ${t.nightMode!=null?o("Night Sound",t.nightMode,a=>e.setEq(t,{nightMode:a})):d}
      ${t.speechEnhancement!=null?o("Speech Enhancement",t.speechEnhancement,a=>e.setEq(t,{speechEnhancement:a})):d}
      ${t.hasTvInput&&this.src.caps.tv?n`<button class="capsule tv" @click=${()=>e.playTv(t)}>${p(h.tv,16)} Switch to TV</button>`:d}
    </div>`}render(){const t=this.store.selectedGroup;if(!t)return d;const e=this.store.members(t);return n`
      <div class="headline">${e.length>1?"Room Volumes":t.name}</div>
      ${this.showGroupVolume&&e.length>1?n`<so-group-volume .store=${this.store} .group=${t}></so-group-volume>`:d}
      ${e.map(s=>{const i=this.drags[s.id]??s.volume,r=this.expanded===s.id;return n`<div class="card">
          <div class="head">
            <span class="ri">${p(Ne(s),18)}</span>
            <span class="name ellipsis">${s.name}</span>
            <span class="num">${Math.round(i)}</span>
            <button class="mini ${s.muted?"dim":""}" title=${s.muted?`Unmute ${s.name}`:`Mute ${s.name}`} @click=${()=>this.store.setPlayerMute(s,!s.muted)}>
              ${p(s.muted?h.volOff:h.volHigh,17)}
            </button>
            <button
              class="mini ${r?"on":"dim"}"
              title="Sound settings for ${s.name}"
              aria-expanded=${r}
              @click=${()=>this.expanded=r?null:s.id}
            >
              ${p(h.tune,17)}
            </button>
          </div>
          <so-slider
            label="${s.name} volume"
            .value=${s.volume}
            ?muted=${s.muted}
            @input=${o=>{this.drags={...this.drags,[s.id]:o.detail},this.store.setPlayerVolume(s,o.detail)}}
            @change=${o=>{this.store.setPlayerVolume(s,o.detail);const a={...this.drags};delete a[s.id],this.drags=a}}
          ></so-slider>
          ${r?this.eqPanel(s):d}
        </div>`})}
    `}};le.styles=[C,w`
      :host {
        display: flex;
        flex-direction: column;
        gap: 12px;
        padding: 16px;
      }
      .card {
        display: flex;
        flex-direction: column;
        gap: 6px;
        padding: 12px;
        border-radius: 14px;
        background: rgba(255, 255, 255, 0.05);
      }
      .head {
        display: flex;
        align-items: center;
        gap: 10px;
        min-height: 24px;
      }
      .head .name {
        flex: 1;
        font-size: 14px;
        font-weight: 500;
      }
      .ri {
        color: var(--so-secondary);
        display: grid;
      }
      .mini {
        width: 26px;
        height: 26px;
        display: grid;
        place-items: center;
        border-radius: 50%;
        color: var(--so-text);
      }
      .mini:hover {
        background: var(--so-fill);
      }
      .mini.dim {
        color: var(--so-secondary);
      }
      .mini.on {
        color: var(--so-accent);
      }
      .num {
        font-size: 12px;
        color: var(--so-secondary);
        font-variant-numeric: tabular-nums;
        min-width: 20px;
        text-align: right;
      }
      .eq {
        display: flex;
        flex-direction: column;
        gap: 4px;
        padding-top: 6px;
        animation: drop 0.2s ease-out;
      }
      @keyframes drop {
        from {
          opacity: 0;
          transform: translateY(-4px);
        }
      }
      .eqrow {
        display: grid;
        grid-template-columns: 56px 1fr 28px;
        align-items: center;
        gap: 8px;
        font-size: 14px;
      }
      .tv {
        margin-top: 6px;
        align-self: flex-start;
      }
      so-group-volume {
        padding: 0 2px;
      }
    `];Ye([f({type:Boolean})],le.prototype,"showGroupVolume",2);Ye([y()],le.prototype,"expanded",2);Ye([y()],le.prototype,"drags",2);le=Ye([k("so-room-volumes")],le);var qr=Object.defineProperty,zr=Object.getOwnPropertyDescriptor,Xe=(t,e,s,i)=>{for(var r=i>1?void 0:i?zr(e,s):e,o=t.length-1,a;o>=0;o--)(a=t[o])&&(r=(i?a(e,s,r):a(r))||r);return i&&r&&qr(e,s,r),r};let ce=class extends M{constructor(){super(...arguments),this.tab="timer",this.editing=null,this.sound="__keep"}connectedCallback(){super.connectedCallback(),this.tab=this.store?.pref("clockTab")??"timer",this.tab==="alarms"&&!this.src.caps.alarms&&(this.tab="timer"),this.store?.loadAlarms(),this.timer=window.setInterval(()=>this.requestUpdate(),1e3)}disconnectedCallback(){super.disconnectedCallback(),clearInterval(this.timer)}setTab(t){this.tab=t,this.editing=null,this.store.save("clockTab",t)}timerView(){const t=this.store.selectedGroup,e=this.src.caps,s=this.store.sleepRemaining(t),i=[15,30,45,60,90,120],r=o=>o<60?`${o} min`:o%60===0?`${o/60} h`:`${Math.floor(o/60)} h ${o%60}`;return n`
      ${s!=null?n`<div class="remaining">
            <div>
              <div class="caption secondary">${t.name} stops in</div>
              <div class="big">${E(Math.max(0,s))}</div>
            </div>
            <button class="capsule destructive" @click=${()=>this.store.setSleepTimer(t,0)}>Turn Off</button>
          </div>`:n`<div class="note">Stop playing in ${t.name} after…</div>`}
      <div class="grid">${i.map(o=>n`<button class="capsule" @click=${()=>this.store.setSleepTimer(t,o)}>${r(o)}</button>`)}</div>
      ${e.sleepTimerRemaining?d:n`<div class="remaining">
            <span class="note">The remaining time isn't reported here.</span>
            <button class="capsule destructive" @click=${()=>this.store.setSleepTimer(t,0)}>Turn Off</button>
          </div>`}
    `}newAlarm(){const t=this.store.selectedGroup;return{id:"",hour:7,minute:0,days:[1,2,3,4,5],once:!1,enabled:!0,roomId:t.coordinatorId,volume:20,includeGroupedRooms:!1,shuffle:!1,durationMins:60,sourceTitle:"Sonos Chime",programUri:"",programMetadata:""}}alarmList(){const t=this.store,e=this.src.caps;return n`
      ${t.alarms.length===0?n`<div class="note">No alarms yet. Alarms live on your speakers, so they ring even when nothing else is running.</div>`:d}
      ${t.alarms.map(s=>n`<div class="alarm ${s.enabled?"":"off"}" role="button" tabindex="0" @click=${()=>this.edit(s)} @keydown=${i=>i.key==="Enter"&&this.edit(s)}>
          <div class="meta">
            <div class="t">${Te(s.hour)}:${Te(s.minute)}</div>
            <div class="caption secondary ellipsis">${[rt(s),t.player(s.roomId)?.name,s.sourceTitle].filter(Boolean).join(" · ")}</div>
          </div>
          <button
            class="switch"
            role="switch"
            aria-label="Enabled"
            aria-checked=${s.enabled}
            @click=${i=>{i.stopPropagation(),t.saveAlarm({...s,enabled:!s.enabled})}}
          ></button>
        </div>`)}
      ${e.alarmCreate?n`<button class="capsule wide-btn" @click=${()=>this.edit(this.newAlarm())}>${p(h.plus,16)} New Alarm</button>`:d}
    `}edit(t){this.editing={...t,days:[...t.days]},this.sound="__keep"}editor(t){const e=this.store,s=this.src.caps.alarmFields,i=o=>this.editing={...t,...o},r=[15,30,60,90,120,180];return r.includes(t.durationMins)||r.push(t.durationMins),n`<div class="form">
      <div class="field">
        <span>Time</span>
        <input
          type="time"
          .value=${`${Te(t.hour)}:${Te(t.minute)}`}
          @change=${o=>{const[a,l]=o.target.value.split(":").map(Number);Number.isNaN(a)||i({hour:a,minute:l||0})}}
        />
      </div>
      ${s.days?n`<div class="days">
              ${si.map((o,a)=>{const l=!t.once&&t.days.includes(a);return n`<button
                  class="round day ${l?"active":""}"
                  title=${ii[a]}
                  aria-pressed=${l}
                  @click=${()=>{let c=l?t.days.filter(u=>u!==a):[...t.days,a];i({days:c,once:c.length===0})}}
                >
                  ${o}
                </button>`})}
            </div>
            <div class="caption secondary" style="margin-top:-6px">${rt(t)}</div>`:n`<div class="field"><span>Repeats</span><span class="secondary">${rt(t)}</span></div>`}
      ${s.room?n`<div class="field">
            <span>Room</span>
            <select @change=${o=>i({roomId:o.target.value})}>
              ${e.players.map(o=>n`<option value=${o.id} ?selected=${o.id===t.roomId}>${o.name}</option>`)}
            </select>
          </div>`:n`<div class="field"><span>Room</span><span class="secondary">${e.player(t.roomId)?.name??"—"}</span></div>`}
      ${s.sound?n`<div class="field">
            <span>Sound</span>
            <select @change=${o=>this.sound=o.target.value}>
              <option value="__keep" ?selected=${this.sound==="__keep"}>${t.sourceTitle}</option>
              ${t.sourceTitle!=="Sonos Chime"?n`<option value="">Sonos Chime</option>`:d}
              ${e.visibleFavorites.map(o=>n`<option value=${o.id} ?selected=${this.sound===o.id}>${o.title}</option>`)}
            </select>
          </div>`:t.sourceTitle?n`<div class="field"><span>Sound</span><span class="secondary ellipsis">${t.sourceTitle}</span></div>`:d}
      ${s.volume?n`<div class="vol">
            <span>Volume</span>
            <so-slider label="Alarm volume" .value=${t.volume} @input=${o=>i({volume:o.detail})}></so-slider>
            <span class="secondary mono" style="text-align:right">${t.volume}</span>
          </div>`:d}
      ${s.duration?n`<div class="field">
            <span>Play for</span>
            <select @change=${o=>i({durationMins:Number(o.target.value)})}>
              ${r.sort((o,a)=>o-a).map(o=>n`<option value=${o} ?selected=${o===t.durationMins}>${o<60?`${o} min`:`${Math.floor(o/60)} h${o%60?` ${o%60}`:""}`}</option>`)}
            </select>
          </div>`:d}
      ${s.includeGroupedRooms?n`<button class="row-toggle" role="switch" aria-checked=${t.includeGroupedRooms} @click=${()=>i({includeGroupedRooms:!t.includeGroupedRooms})}>
            <span>Include grouped rooms</span><span class="switch" aria-checked=${t.includeGroupedRooms}></span>
          </button>`:d}
      ${s.shuffle?n`<button class="row-toggle" role="switch" aria-checked=${t.shuffle} @click=${()=>i({shuffle:!t.shuffle})}>
            <span>Shuffle</span><span class="switch" aria-checked=${t.shuffle}></span>
          </button>`:d}
      <div class="buttons">
        ${t.id&&this.src.caps.alarmDelete?n`<button
              class="capsule destructive"
              @click=${()=>{e.deleteAlarm(t),this.editing=null}}
            >
              ${p(h.trash,16)} Delete
            </button>`:d}
        <span class="spacer"></span>
        <button class="capsule" @click=${()=>this.editing=null}>Cancel</button>
        <button
          class="capsule prominent"
          @click=${()=>{e.saveAlarm(t,this.sound==="__keep"?void 0:this.sound),this.editing=null}}
        >
          Save
        </button>
      </div>
    </div>`}render(){if(!this.store.selectedGroup)return d;const t=this.src.caps;return n`
      ${t.alarms?n`<div class="seg" role="tablist">
            <button role="tab" aria-selected=${this.tab==="timer"} @click=${()=>this.setTab("timer")}>Sleep Timer</button>
            <button role="tab" aria-selected=${this.tab==="alarms"} @click=${()=>this.setTab("alarms")}>Alarms</button>
          </div>`:d}
      ${this.tab==="timer"?this.timerView():this.editing?this.editor(this.editing):this.alarmList()}
    `}};ce.styles=[C,w`
      :host {
        display: flex;
        flex-direction: column;
        gap: 14px;
        padding: 16px;
      }
      .seg {
        display: grid;
        grid-template-columns: 1fr 1fr;
        padding: 2px;
        border-radius: 9px;
        background: rgba(255, 255, 255, 0.08);
      }
      .seg button {
        height: 28px;
        border-radius: 7px;
        font-size: 13px;
        font-weight: 500;
        color: var(--so-secondary);
      }
      .seg button[aria-selected='true'] {
        background: rgba(255, 255, 255, 0.18);
        color: var(--so-text);
        box-shadow: 0 1px 4px rgba(0, 0, 0, 0.25);
      }
      .remaining {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
      }
      .big {
        font-size: 34px;
        font-weight: 600;
        font-variant-numeric: tabular-nums;
        line-height: 1.1;
      }
      .grid {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 8px;
      }
      .grid .capsule {
        justify-content: center;
        height: 34px;
      }
      .alarm {
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 6px 4px;
        border-radius: 10px;
        cursor: pointer;
        text-align: left;
        width: 100%;
      }
      .alarm:hover {
        background: rgba(255, 255, 255, 0.05);
      }
      .alarm .t {
        font-size: 26px;
        font-weight: 600;
        font-variant-numeric: tabular-nums;
      }
      .alarm .meta {
        flex: 1;
        min-width: 0;
      }
      .alarm.off .t {
        color: var(--so-secondary);
      }
      .wide-btn {
        justify-content: center;
        width: 100%;
        height: 34px;
      }
      .note {
        font-size: 13px;
        color: var(--so-secondary);
        line-height: 1.4;
      }
      /* editor */
      .form {
        display: flex;
        flex-direction: column;
        gap: 12px;
        font-size: 14px;
      }
      .field {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
      }
      input[type='time'],
      select {
        font: inherit;
        color: var(--so-text);
        background: rgba(255, 255, 255, 0.1);
        border: 0.5px solid var(--so-hairline);
        border-radius: 8px;
        padding: 5px 8px;
        color-scheme: dark;
        min-width: 0;
        max-width: 60%;
      }
      input[type='time'] {
        font-size: 22px;
        font-weight: 600;
        font-variant-numeric: tabular-nums;
      }
      .days {
        display: flex;
        gap: 6px;
        flex-wrap: wrap;
      }
      .day {
        width: 32px;
        height: 32px;
        font-size: 12px;
        font-weight: 700;
      }
      .day.active {
        background: color-mix(in srgb, var(--so-accent) 70%, transparent);
        color: white;
      }
      .vol {
        display: grid;
        grid-template-columns: auto 1fr 28px;
        gap: 10px;
        align-items: center;
      }
      .buttons {
        display: flex;
        gap: 8px;
        align-items: center;
      }
      .buttons .spacer {
        flex: 1;
      }
    `];Xe([y()],ce.prototype,"tab",2);Xe([y()],ce.prototype,"editing",2);Xe([y()],ce.prototype,"sound",2);ce=Xe([k("so-clock")],ce);/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */const Xt=(t,e,s)=>{const i=new Map;for(let r=e;r<=s;r++)i.set(t[r],r);return i},Jt=ps(class extends us{constructor(t){if(super(t),t.type!==di.CHILD)throw Error("repeat() can only be used in text expressions")}dt(t,e,s){let i;s===void 0?s=e:e!==void 0&&(i=e);const r=[],o=[];let a=0;for(const l of t)r[a]=i?i(l,a):a,o[a]=s(l,a),a++;return{values:o,keys:r}}render(t,e,s){return this.dt(t,e,s).values}update(t,[e,s,i]){const r=ui(t),{values:o,keys:a}=this.dt(e,s,i);if(!Array.isArray(r))return this.ut=a,o;const l=this.ut??=[],c=[];let u,m,g=0,v=r.length-1,b=0,$=o.length-1;for(;g<=v&&b<=$;)if(r[g]===null)g++;else if(r[v]===null)v--;else if(l[g]===a[b])c[b]=Z(r[g],o[b]),g++,b++;else if(l[v]===a[$])c[$]=Z(r[v],o[$]),v--,$--;else if(l[g]===a[$])c[$]=Z(r[g],o[$]),$e(t,c[$+1],r[g]),g++,$--;else if(l[v]===a[b])c[b]=Z(r[v],o[b]),$e(t,r[g],r[v]),v--,b++;else if(u===void 0&&(u=Xt(a,b,$),m=Xt(l,g,v)),u.has(l[g]))if(u.has(l[v])){const x=m.get(a[b]),_=x!==void 0?r[x]:null;if(_===null){const O=$e(t,r[g]);Z(O,o[b]),c[b]=O}else c[b]=Z(_,o[b]),$e(t,r[g],_),r[x]=null;b++}else ot(r[v]),v--;else ot(r[g]),g++;for(;b<=$;){const x=$e(t,c[$+1]);Z(x,o[b]),c[b++]=x}for(;g<=v;){const x=r[g++];x!==null&&ot(x)}return this.ut=a,ms(t,c),X}});var Ur=Object.defineProperty,Fr=Object.getOwnPropertyDescriptor,P=(t,e,s,i)=>{for(var r=i>1?void 0:i?Fr(e,s):e,o=t.length-1,a;o>=0;o--)(a=t[o])&&(r=(i?a(e,s,r):a(r))||r);return i&&r&&Ur(e,s,r),r};const Ve=w`
  :host {
    display: flex;
    flex-direction: column;
    padding: 6px;
    min-width: 210px;
  }
  .head {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 8px 10px 6px;
    font-size: 12px;
    color: var(--so-secondary);
  }
  .head .back {
    width: 22px;
    height: 22px;
    margin: -4px 0 -4px -6px;
    border-radius: 50%;
    display: grid;
    place-items: center;
  }
  .head .back:hover {
    background: var(--so-fill-hover);
    color: var(--so-text);
  }
  .item {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 8px 10px;
    border-radius: 8px;
    font-size: 14px;
    text-align: left;
    width: 100%;
  }
  .item:hover:not(:disabled) {
    background: var(--so-accent);
    color: white;
  }
  .item.destructive {
    color: #ff6961;
  }
  .item.destructive:hover {
    background: #ff453a;
    color: white;
  }
  .item .ellipsis {
    flex: 1;
  }
  .note {
    padding: 6px 10px 8px;
    font-size: 12px;
    color: var(--so-tertiary);
  }
  .group {
    padding: 8px 10px 2px;
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.03em;
    color: var(--so-tertiary);
    text-transform: uppercase;
  }
  .spin {
    width: 14px;
    height: 14px;
    border-radius: 50%;
    border: 2px solid rgba(255, 255, 255, 0.2);
    border-top-color: white;
    animation: spin 0.8s linear infinite;
    margin: 6px 10px;
  }
  @keyframes spin {
    to {
      transform: rotate(1turn);
    }
  }
`;let q=class extends S{constructor(){super(...arguments),this.heading="",this.placeholder="Name",this.value="",this.confirmLabel="Create",this.text=""}willUpdate(t){t.has("value")&&(this.text=this.value)}firstUpdated(){requestAnimationFrame(()=>{this.input?.focus(),this.input?.select()})}submit(t){t?.preventDefault();const e=this.text.trim();e&&this.dispatchEvent(new CustomEvent("submit",{detail:e}))}cancel(){this.dispatchEvent(new CustomEvent("cancel"))}render(){return n`<form @submit=${t=>this.submit(t)}>
      ${this.heading?n`<div class="h" style="margin-bottom:10px">${this.heading}</div>`:d}
      <input
        .value=${this.text}
        placeholder=${this.placeholder}
        aria-label=${this.heading||this.placeholder}
        maxlength="100"
        @input=${t=>this.text=t.target.value}
        @keydown=${t=>{t.key==="Escape"&&(t.stopPropagation(),this.cancel())}}
      />
      <div class="buttons" style="margin-top:10px">
        <button type="button" class="capsule" @click=${()=>this.cancel()}>Cancel</button>
        <button type="submit" class="capsule prominent" ?disabled=${!this.text.trim()}>${this.confirmLabel}</button>
      </div>
    </form>`}};q.styles=[C,w`
      :host {
        display: flex;
        flex-direction: column;
        gap: 10px;
        padding: 10px;
        min-width: 220px;
      }
      .h {
        font-size: 13px;
        font-weight: 600;
      }
      input {
        height: 34px;
        padding: 0 12px;
        border-radius: 10px;
        border: 0.5px solid var(--so-hairline);
        background: rgba(0, 0, 0, 0.25);
        color: var(--so-text);
        font: inherit;
        font-size: 14px;
        outline: none;
        width: 100%;
      }
      input:focus {
        border-color: var(--so-accent);
      }
      .buttons {
        display: flex;
        justify-content: flex-end;
        gap: 8px;
      }
    `];P([f()],q.prototype,"heading",2);P([f()],q.prototype,"placeholder",2);P([f()],q.prototype,"value",2);P([f()],q.prototype,"confirmLabel",2);P([cs("input")],q.prototype,"input",2);P([y()],q.prototype,"text",2);q=P([k("so-prompt")],q);let Me=class extends S{constructor(){super(...arguments),this.heading="",this.actions=[]}render(){return n`${this.heading?n`<div class="head"><span class="ellipsis">${this.heading}</span></div>`:d}
    ${this.actions.map((t,e)=>n`<button class="item" @click=${()=>this.dispatchEvent(new CustomEvent("pick",{detail:e}))}>
        ${p(t.icon,18)}<span class="ellipsis">${t.label}</span>
      </button>`)}`}};Me.styles=[C,Ve];P([f()],Me.prototype,"heading",2);P([f({attribute:!1})],Me.prototype,"actions",2);Me=P([k("so-actions")],Me);let de=class extends S{constructor(){super(...arguments),this.heading="",this.message="",this.confirmLabel="Delete"}firstUpdated(){requestAnimationFrame(()=>this.renderRoot.querySelector(".danger")?.focus())}render(){return n`${this.heading?n`<div class="h">${this.heading}</div>`:d}
      ${this.message?n`<div class="m">${this.message}</div>`:d}
      <div class="buttons">
        <button class="capsule" @click=${()=>this.dispatchEvent(new CustomEvent("cancel"))}>Cancel</button>
        <button class="capsule danger" @click=${()=>this.dispatchEvent(new CustomEvent("confirm"))}>${this.confirmLabel}</button>
      </div>`}};de.styles=[C,w`
      :host {
        display: flex;
        flex-direction: column;
        gap: 6px;
        padding: 12px;
        min-width: 220px;
      }
      .h {
        font-size: 14px;
        font-weight: 600;
      }
      .m {
        font-size: 13px;
        color: var(--so-secondary);
      }
      .buttons {
        display: flex;
        justify-content: flex-end;
        gap: 8px;
        margin-top: 8px;
      }
      .danger {
        background: #ff453a;
        color: white;
        border-color: transparent;
      }
      .danger:hover {
        background: #ff5a50 !important;
      }
    `];P([f()],de.prototype,"heading",2);P([f()],de.prototype,"message",2);P([f()],de.prototype,"confirmLabel",2);de=P([k("so-confirm")],de);let J=class extends M{constructor(){super(...arguments),this.naming=null,this.mine=null,this.mineError=null}connectedCallback(){super.connectedCallback();const t=this.what;re(t)&&this.src.caps.servicePlaylists&&this.store.servicePlaylists(t.serviceId).then(e=>this.mine=e.filter(s=>s.id!==t.id)).catch(e=>{this.mine=[],this.mineError=e instanceof Error?e.message:String(e)})}done(){this.closePopover()}add(t){this.store.addToPlaylist(t,this.what),this.done()}addMine(t){re(this.what)&&this.store.addToServicePlaylist(t,this.what),this.done()}create(t){const e=this.what;this.naming==="service"&&re(e)?this.store.createServicePlaylist(e.serviceId,t,e):this.store.addToNewPlaylist(t,e),this.done()}render(){const t=this.store,e=this.what,s=re(e),i=s?t.serviceName(e.serviceId):"";if(this.naming)return n`<so-prompt
        heading=${this.naming==="service"?`New ${i} Playlist`:"New Sonos Playlist"}
        placeholder="Playlist name"
        confirmLabel="Create"
        @submit=${a=>this.create(a.detail)}
        @cancel=${()=>this.naming=null}
      ></so-prompt>`;const r=t.source.caps.editPlaylists,o=t.playlists.filter(a=>a.id!==(s?"":e.id));return n`<div class="head">
        <button class="back" title="Back" aria-label="Back" @click=${()=>this.dispatchEvent(new CustomEvent("back"))}>${p(h.left,18)}</button>
        <span class="ellipsis">Add “${e.title}” to</span>
      </div>
      ${r?n`${s&&t.source.caps.servicePlaylists?n`<div class="group">Sonos Playlists</div>`:d}
            ${o.map(a=>n`<button class="item" @click=${()=>this.add(a)}>${p(h.playlist,18)}<span class="ellipsis">${a.title}</span></button>`)}
            <button class="item" @click=${()=>this.naming="sonos"}>${p(h.plus,18)} ${s?"New Sonos Playlist…":"New Playlist…"}</button>`:d}
      ${s&&t.source.caps.servicePlaylists?n`<div class="group">${i}</div>
            ${this.mine==null?n`<div class="spin" aria-label="Loading"></div>`:this.mine.map(a=>n`<button class="item" @click=${()=>this.addMine(a)}>${p(h.playlist,18)}<span class="ellipsis">${a.title}</span></button>`)}
            ${this.mineError?n`<div class="note ellipsis" title=${this.mineError}>${this.mineError}</div>`:d}
            <button class="item" @click=${()=>this.naming="service"}>${p(h.plus,18)} New ${i} Playlist…</button>`:d}`}};J.styles=[C,Ve];P([f({attribute:!1})],J.prototype,"what",2);P([y()],J.prototype,"naming",2);P([y()],J.prototype,"mine",2);P([y()],J.prototype,"mineError",2);J=P([k("so-add-to-playlist")],J);function jr(t,e,s){const r=[...e.parentElement.querySelectorAll(":scope > [data-index]")],o=r.indexOf(e),a=t.clientY,l=e.getBoundingClientRect().height;let c=o;const u=t.currentTarget;u.setPointerCapture(t.pointerId),e.classList.add("dragging");const m=v=>{const b=v.clientY-a;c=Math.max(0,Math.min(r.length-1,o+Math.round(b/l))),e.style.transform=`translateY(${b}px)`,r.forEach(($,x)=>{if($===e)return;const _=o<c&&x>o&&x<=c?-l:o>c&&x>=c&&x<o?l:0;$.style.transform=_?`translateY(${_}px)`:""})},g=()=>{u.removeEventListener("pointermove",m),u.removeEventListener("pointerup",g),u.removeEventListener("pointercancel",g),r.forEach(v=>{v.style.transition="none",v.style.transform=""}),requestAnimationFrame(()=>requestAnimationFrame(()=>r.forEach(v=>v.style.transition=""))),e.classList.remove("dragging"),c!==o&&s(o,c)};u.addEventListener("pointermove",m),u.addEventListener("pointerup",g),u.addEventListener("pointercancel",g)}let ee=class extends M{constructor(){super(...arguments),this.tracks=null,this.error=null,this.step="list"}connectedCallback(){super.connectedCallback(),this.load()}async load(){try{this.tracks=await this.store.playlistTracks(this.item.id),this.error=null}catch(t){this.error=t instanceof Error?t.message:String(t),this.tracks??=[]}}get current(){return this.store.playlists.find(t=>t.id===this.item.id)??this.item}async removeTrack(t){this.tracks=(this.tracks??[]).filter(e=>e!==t).map((e,s)=>({...e,position:s+1})),await this.store.removeFromPlaylist(this.current,[t.position]),this.load()}async move(t,e){const s=[...this.tracks??[]],[i]=s.splice(t,1);s.splice(e,0,i),this.tracks=s.map((r,o)=>({...r,position:o+1})),await this.store.moveInPlaylist(this.current,t+1,e+1),this.load()}onKey(t,e){const s=this.tracks?.length??0,i=t.key==="ArrowUp"?e-1:t.key==="ArrowDown"?e+1:-1;i<0||i>=s||(t.preventDefault(),this.move(e,i).then(()=>this.renderRoot.querySelectorAll(".grip")[i]?.focus()))}row(t,e){const s=this.src.caps.editPlaylists;return n`<div class="row" data-index=${e}>
      ${s?n`<span
            class="grip"
            role="button"
            tabindex="0"
            title="Drag to reorder (or use ↑ ↓)"
            aria-label="Move ${t.title}"
            @pointerdown=${i=>{i.preventDefault(),jr(i,i.currentTarget.closest(".row"),(r,o)=>this.move(r,o))}}
            @keydown=${i=>this.onKey(i,e)}
            >${p(h.drag,18)}</span
          >`:d}
      <so-artwork .url=${this.src.artUrl(t.artUrl)} .seed=${t.album??t.title} radius="5"></so-artwork>
      <div class="meta">
        <span class="t ellipsis">${t.title}</span>
        ${t.artist?n`<span class="caption secondary ellipsis">${t.artist}</span>`:d}
      </div>
      ${t.durationSecs>0?n`<span class="dur">${E(t.durationSecs)}</span>`:d}
      ${s?n`<button class="rm" title="Remove from Playlist" aria-label="Remove ${t.title}" @click=${()=>this.removeTrack(t)}>${p(h.close,16)}</button>`:d}
    </div>`}render(){const t=this.current,e=this.src.caps;if(this.step==="rename")return n`<so-prompt
        heading="Rename Playlist"
        .value=${t.title}
        confirmLabel="Rename"
        @submit=${r=>{this.store.renamePlaylist(t,r.detail),this.step="list"}}
        @cancel=${()=>this.step="list"}
      ></so-prompt>`;if(this.step==="delete")return n`<so-confirm
        heading="Delete “${t.title}”?"
        message="The playlist is removed from your Sonos system."
        confirmLabel="Delete Playlist"
        @confirm=${()=>{this.store.deletePlaylist(t),this.closePopover()}}
        @cancel=${()=>this.step="list"}
      ></so-confirm>`;const s=this.tracks,i=(s??[]).reduce((r,o)=>r+o.durationSecs,0);return n`<header>
        <so-artwork .url=${this.src.artUrl(t.artUrl)} .icon=${h.playlist} .seed=${t.title} radius="10"></so-artwork>
        <div class="title">
          ${e.editPlaylists?n`<button class="name ellipsis editable" title="Rename" @click=${()=>this.step="rename"}>${t.title}</button>`:n`<div class="name ellipsis">${t.title}</div>`}
          <span class="caption secondary">Sonos Playlist</span>
        </div>
      </header>
      <div class="actions">
        <button class="capsule prominent" ?disabled=${!s?.length} @click=${()=>{this.store.playItem(t,"replaceQueue"),this.closePopover()}}>${p(h.play,16)} Play</button>
        ${e.queueActions?n`<button class="capsule" ?disabled=${!s?.length} @click=${()=>{this.store.playItem(t,"addToEnd"),this.closePopover()}}>${p(h.addToQueue,16)} Add to Queue</button>`:d}
      </div>
      ${s==null?n`<div class="center"><div class="spin"></div></div>`:this.error?n`<div class="empty">${p(h.alert,18)} ${this.error}</div>`:s.length===0?n`<div class="empty">This playlist is empty. Add songs from search results or favorites with “Add to Playlist”.</div>`:n`<div class="list">${s.map((r,o)=>this.row(r,o))}</div>`}
      <footer>
        <span>${s?.length?`${s.length} ${s.length===1?"song":"songs"}${i>0?` · ${E(i)}`:""}`:""}</span>
        ${e.editPlaylists?n`<button class="capsule destructive" @click=${()=>this.step="delete"}>${p(h.trash,16)} Delete Playlist</button>`:d}
      </footer>`}};ee.styles=[C,Ve,w`
      :host {
        padding: 0;
        min-width: 0;
      }
      header {
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 14px 16px 10px;
      }
      header so-artwork {
        width: 56px;
      }
      .title {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;
        align-items: flex-start;
      }
      .name {
        font-size: 19px;
        font-weight: 700;
        max-width: 100%;
        text-align: left;
        border-radius: 6px;
      }
      .editable:hover {
        background: var(--so-fill);
      }
      .actions {
        display: flex;
        gap: 8px;
        padding: 0 16px 10px;
      }
      .list {
        padding: 0 6px;
        display: flex;
        flex-direction: column;
      }
      .row {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 5px 8px;
        border-radius: 10px;
        background: transparent;
        transition: transform 0.18s ease;
      }
      .row:hover {
        background: rgba(255, 255, 255, 0.05);
      }
      .row.dragging {
        transition: none;
        background: rgba(60, 60, 72, 0.92);
        box-shadow: 0 6px 20px rgba(0, 0, 0, 0.35);
        position: relative;
        z-index: 2;
      }
      .row so-artwork {
        width: 34px;
      }
      .meta {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;
      }
      .t {
        font-size: 14px;
      }
      .dur {
        font-size: 12px;
        color: var(--so-tertiary);
        font-variant-numeric: tabular-nums;
      }
      .rm,
      .grip {
        width: 26px;
        height: 26px;
        border-radius: 50%;
        display: grid;
        place-items: center;
        color: var(--so-secondary);
        flex: none;
      }
      .rm:hover {
        background: var(--so-fill);
        color: var(--so-text);
      }
      .grip {
        cursor: grab;
        touch-action: none;
        color: var(--so-tertiary);
      }
      .grip:focus-visible {
        color: var(--so-text);
      }
      footer {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 10px 16px 14px;
        font-size: 12px;
        color: var(--so-secondary);
      }
      .empty {
        padding: 26px 20px 30px;
        text-align: center;
        color: var(--so-secondary);
        font-size: 14px;
      }
      .center {
        display: grid;
        place-items: center;
        padding: 30px;
      }
    `];P([f({attribute:!1})],ee.prototype,"item",2);P([y()],ee.prototype,"tracks",2);P([y()],ee.prototype,"error",2);P([y()],ee.prototype,"step",2);ee=P([k("so-playlist-detail")],ee);var Br=Object.defineProperty,Gr=Object.getOwnPropertyDescriptor,I=(t,e,s,i)=>{for(var r=i>1?void 0:i?Gr(e,s):e,o=t.length-1,a;o>=0;o--)(a=t[o])&&(r=(i?a(e,s,r):a(r))||r);return i&&r&&Br(e,s,r),r};const ke=t=>t.section==="input"||!t.section&&t.subtitle==="Line-In",es=t=>t.section==="radio"||!t.section&&t.isStream&&!ke(t),K=t=>t.kind==="playlist";function Zr(t){return ke(t)?h.input:t.isStream?h.radio:t.kind==="playlist"?h.playlist:h.star}function Qr(t){t.dispatchEvent(new CustomEvent("so-focus-search",{bubbles:!0,composed:!0}))}function _t(t,e){const s=e[0];return K(s)?{kind:"confirm",heading:`Delete “${s.title}”?`,message:"The playlist is removed from your Sonos system.",confirmLabel:"Delete Playlist",run:()=>t.deletePlaylist(s)}:{kind:"confirm",heading:`Remove “${s.title.replace("Audio Component: ","")}”?`,message:"It is removed from Sonos Favorites in every Sonos app.",confirmLabel:"Remove",run:()=>t.removeFavorites(e)}}let he=class extends M{constructor(){super(...arguments),this.editing=!1,this.opens=!1,this.lastPointer="mouse"}menu(t){t.preventDefault(),t.stopPropagation(),!(this.editing||t.type==="contextmenu"&&this.lastPointer==="touch")&&this.openPopover({kind:"item",item:this.item},t.currentTarget??this)}get hasMenu(){const t=this.item,e=this.src.caps;return!t.isStream&&e.queueActions||(K(t)?e.editPlaylists:e.editFavorites)}get removable(){return K(this.item)?this.src.caps.editPlaylists:this.src.caps.editFavorites}activate(){this.editing||(this.opens?this.openPopover({kind:"playlist",item:this.item},this):this.store.playItem(this.item))}render(){const t=this.item,e=this.editing,s=this.opens&&!e,i=t.subtitle||(s&&K(t)?"Sonos Playlist":"");return n`<button
      class="tile"
      title=${e?`Drag to reorder ${t.title}`:s?`Open ${t.title}`:`Play ${t.title}`}
      @pointerdown=${r=>this.lastPointer=r.pointerType}
      @click=${()=>this.activate()}
      @contextmenu=${r=>this.menu(r)}
    >
      <div class="art">
        ${e&&this.removable?n`<span
              class="badge"
              role="button"
              data-nodrag
              aria-label=${K(t)?`Delete ${t.title}`:`Remove ${t.title} from Favorites`}
              title=${K(t)?"Delete Playlist":"Remove from Favorites"}
              @click=${r=>{r.stopPropagation(),this.openPopover(_t(this.store,[t]),r.currentTarget)}}
              >${p(h.minus,16)}</span
            >`:d}
        <so-artwork .url=${this.src.artUrl(t.artUrl)} .icon=${Zr(t)} .seed=${t.title} radius="12"></so-artwork>
        ${!e&&this.hasMenu?n`<span class="more" role="button" aria-label="More for ${t.title}" title="More" @click=${r=>this.menu(r)}>${p(h.more,18)}</span>`:d}
        ${e?d:s?n`<span
                class="play"
                role="button"
                aria-label="Play ${t.title}"
                title="Play"
                @click=${r=>{r.stopPropagation(),this.store.playItem(t)}}
                >${p(h.play,18)}</span
              >`:n`<span class="play">${p(h.play,18)}</span>`}
      </div>
      <div class="t ellipsis">${t.title}</div>
      ${i?n`<div class="s ellipsis">${i}</div>`:d}
    </button>`}};he.styles=[C,w`
      :host {
        display: block;
        min-width: 0;
        /* Press and hold edits Home: no callout, selection or image drag. */
        -webkit-touch-callout: none;
        -webkit-user-select: none;
        user-select: none;
        -webkit-user-drag: none;
      }
      :host([editing]) {
        cursor: grab;
      }
      .tile {
        display: flex;
        flex-direction: column;
        gap: 6px;
        width: 100%;
        text-align: left;
        transition: transform 0.3s cubic-bezier(0.3, 1.5, 0.6, 1);
      }
      :host(:not([editing])) .tile:hover {
        transform: scale(1.03);
      }
      :host(:not([editing])) .tile:active {
        transform: scale(0.98);
      }
      :host([editing]) .tile {
        cursor: grab;
      }
      .art {
        position: relative;
        border-radius: 12px;
        box-shadow: 0 3px 8px rgba(0, 0, 0, 0.12);
        transition: box-shadow 0.3s;
      }
      .tile:hover .art {
        box-shadow: 0 6px 20px rgba(0, 0, 0, 0.3);
      }
      .play,
      .more {
        position: absolute;
        bottom: 8px;
        width: 32px;
        height: 32px;
        border-radius: 50%;
        display: grid;
        place-items: center;
        background: rgba(30, 30, 38, 0.55);
        -webkit-backdrop-filter: blur(12px);
        backdrop-filter: blur(12px);
        border: 0.5px solid rgba(255, 255, 255, 0.18);
        opacity: 0;
        transform: scale(0.7);
        transition:
          opacity 0.2s,
          transform 0.25s cubic-bezier(0.3, 1.5, 0.6, 1);
      }
      .play {
        right: 8px;
      }
      .more {
        left: 8px;
      }
      .tile:hover .play,
      .tile:hover .more,
      .tile:focus-visible .play {
        opacity: 1;
        transform: scale(1);
      }
      @media (hover: none) {
        .more,
        :host([opens]) .play {
          opacity: 1;
          transform: scale(0.85);
        }
      }
      :host([opens]) .play:hover {
        background: var(--so-accent);
      }
      .badge {
        position: absolute;
        top: -7px;
        left: -7px;
        z-index: 1;
        width: 26px;
        height: 26px;
        border-radius: 50%;
        display: grid;
        place-items: center;
        background: rgba(70, 70, 80, 0.92);
        -webkit-backdrop-filter: blur(12px);
        backdrop-filter: blur(12px);
        border: 0.5px solid rgba(255, 255, 255, 0.25);
        box-shadow: 0 2px 6px rgba(0, 0, 0, 0.35);
        cursor: pointer;
        animation: badge 0.25s cubic-bezier(0.3, 1.5, 0.6, 1);
      }
      .badge:hover {
        background: #ff453a;
      }
      @keyframes badge {
        from {
          transform: scale(0.3);
          opacity: 0;
        }
      }
      .t {
        font-size: 14px;
        font-weight: 500;
      }
      .s {
        font-size: 12px;
        color: var(--so-secondary);
        margin-top: -4px;
      }
    `];I([f({attribute:!1})],he.prototype,"item",2);I([f({type:Boolean,reflect:!0})],he.prototype,"editing",2);I([f({type:Boolean,reflect:!0})],he.prototype,"opens",2);he=I([k("so-tile")],he);let pe=class extends M{constructor(){super(...arguments),this.step="main"}go(t){this.store.playItem(this.item,t),this.closePopover()}render(){const t=this.item,e=this.store,s=this.src.caps,i=K(t);switch(this.step){case"add":return n`<so-add-to-playlist .store=${e} .what=${t} @back=${()=>this.step="main"}></so-add-to-playlist>`;case"rename":return n`<so-prompt
          heading="Rename Playlist"
          .value=${t.title}
          confirmLabel="Rename"
          @submit=${a=>{e.renamePlaylist(t,a.detail),this.closePopover()}}
          @cancel=${()=>this.step="main"}
        ></so-prompt>`;case"remove":case"delete":{const a=_t(e,[t]);return n`<so-confirm
          heading=${a.heading}
          message=${a.message}
          confirmLabel=${a.confirmLabel}
          @confirm=${()=>{a.run(),this.closePopover()}}
          @cancel=${()=>this.step="main"}
        ></so-confirm>`}}const r=!t.isStream&&s.queueActions,o=!t.isStream&&s.editPlaylists;return n`<div class="head"><span class="ellipsis">${t.title}</span></div>
      ${i?n`<button class="item" @click=${()=>this.openPopover({kind:"playlist",item:t},this.anchor?.isConnected?this.anchor:this)}>
              ${p(h.list,18)} Open
            </button>
            <div class="divider"></div>`:d}
      ${r?n`<button class="item" @click=${()=>this.go("playNow")}>${p(h.play,18)} Play Now</button>
            <button class="item" @click=${()=>this.go("playNext")}>${p(h.playNext,18)} Play Next</button>
            <button class="item" @click=${()=>this.go("addToEnd")}>${p(h.addToQueue,18)} Add to Queue</button>
            <div class="divider"></div>
            <button class="item" @click=${()=>this.go("replaceQueue")}>${p(h.replace,18)} Replace Queue</button>`:n`<button class="item" @click=${()=>this.go("playNow")}>${p(h.play,18)} Play</button>`}
      ${o||(i?s.editPlaylists:s.editFavorites)?n`<div class="divider"></div>`:d}
      ${o?n`<button class="item" @click=${()=>this.step="add"}>${p(h.addToQueue,18)} Add to Playlist…</button>`:d}
      ${i&&s.editPlaylists?n`<button class="item" @click=${()=>this.step="rename"}>${p(h.pencil,18)} Rename…</button>
            <button class="item destructive" @click=${()=>this.step="delete"}>${p(h.trash,18)} Delete Playlist</button>`:d}
      ${!i&&s.editFavorites?n`<button class="item destructive" @click=${()=>this.step="remove"}>${p(h.favoriteRemove,18)} Remove from Favorites</button>`:d}`}};pe.styles=[C,Ve];I([f({attribute:!1})],pe.prototype,"item",2);I([f({attribute:!1})],pe.prototype,"anchor",2);I([y()],pe.prototype,"step",2);pe=I([k("so-item-menu")],pe);const Kr=500,Wr=6;let ue=class extends M{constructor(){super(...arguments),this.width=1e3,this.editing=!1,this.dragOrder=null,this.swallowClick=!1,this.onTouchMove=t=>{this.drag?.active&&t.preventDefault()},this.onClickCapture=t=>{this.swallowClick&&(this.swallowClick=!1,t.preventDefault(),t.stopPropagation())},this.onDragStart=t=>t.preventDefault(),this.onContextMenu=t=>{(this.drag||this.editing)&&t.preventDefault()},this.onEscape=t=>{t.key==="Escape"&&this.editing&&!t.defaultPrevented&&this.setEditing(!1)},this.onPointerDown=t=>{if(this.swallowClick=!1,t.button!==0||this.drag)return;const e=this.target(t);if(!e||this.editing&&!e.id)return;const s={key:e.key,id:e.id,el:e.el,pointerId:t.pointerId,x0:t.clientX,y0:t.clientY,ox:e.el.offsetLeft,oy:e.el.offsetTop,x:t.clientX,y:t.clientY,active:!1,hold:!this.editing};this.drag=s,s.hold?s.timer=window.setTimeout(()=>{s.timer=void 0,this.swallowClick=!0,navigator.vibrate?.(10),this.editing=!0,s.id?t.pointerType==="touch"&&this.lift():this.endDrag(!1)},Kr):t.pointerType==="touch"&&(s.timer=window.setTimeout(()=>{s.timer=void 0,this.lift()},280)),window.addEventListener("pointermove",this.onPointerMove),window.addEventListener("pointerup",this.onPointerUp),window.addEventListener("pointercancel",this.onPointerCancel)},this.onPointerMove=t=>{const e=this.drag;if(!e||t.pointerId!==e.pointerId)return;e.x=t.clientX,e.y=t.clientY;const s=Math.hypot(e.x-e.x0,e.y-e.y0);if(!e.active){if(e.timer!==void 0){s>(t.pointerType==="touch"?8:Wr)&&this.endDrag(!1);return}if(s<5)return;this.lift()}t.preventDefault(),this.place();const i=this.dragOrder;if(!i)return;const r=e.el.parentElement,o=[...r.querySelectorAll(":scope > [data-id]")].find(u=>{if(u===e.el)return!1;const m=u.getBoundingClientRect();return e.x>=m.left&&e.x<=m.right&&e.y>=m.top&&e.y<=m.bottom});if(!o)return;const a=i.ids.indexOf(e.id),l=i.ids.indexOf(o.dataset.id);if(a<0||l<0||a===l)return;const c=[...i.ids];c.splice(a,1),c.splice(l,0,e.id),this.recordFlip(r),this.dragOrder={...i,ids:c}},this.onPointerUp=t=>{this.drag&&t.pointerId===this.drag.pointerId&&this.endDrag(!0)},this.onPointerCancel=t=>{this.drag&&t.pointerId===this.drag.pointerId&&this.endDrag(!1)},this.onKeyDown=t=>{if(!this.editing)return;const e=t.key==="ArrowLeft"||t.key==="ArrowUp"?-1:t.key==="ArrowRight"||t.key==="ArrowDown"?1:0;if(!e)return;const s=this.target(t);if(!s)return;t.preventDefault();const i=this.ids(s.key),r=i.indexOf(s.id),o=r+e;r<0||o<0||o>=i.length||(i.splice(r,1),i.splice(o,0,s.id),this.store.setTileOrder(s.key,i),this.updateComplete.then(()=>{const a=this.renderRoot.querySelector(`[data-key="${s.key}"] > [data-id="${CSS.escape(s.id)}"]`);(a?.shadowRoot?.querySelector("button")??a?.querySelector("button"))?.focus()}))}}connectedCallback(){super.connectedCallback(),this.addEventListener("touchmove",this.onTouchMove,{passive:!1}),this.addEventListener("click",this.onClickCapture,{capture:!0}),this.addEventListener("dragstart",this.onDragStart),this.addEventListener("contextmenu",this.onContextMenu),window.addEventListener("keydown",this.onEscape)}disconnectedCallback(){super.disconnectedCallback(),this.removeEventListener("touchmove",this.onTouchMove),this.removeEventListener("click",this.onClickCapture,{capture:!0}),this.removeEventListener("dragstart",this.onDragStart),this.removeEventListener("contextmenu",this.onContextMenu),window.removeEventListener("keydown",this.onEscape),this.endDrag(!1)}get isEditing(){return this.editing}setEditing(t){this.endDrag(!1),this.editing=t}sections(){const t=this.store,e=t.visibleFavorites,s=e.filter(ke).filter((o,a,l)=>l.findIndex(c=>c.title===o.title)===a),i={music:e.filter(o=>!ke(o)&&!es(o)),radio:e.filter(es),playlists:t.playlists,inputs:s},r={};for(const o of Object.keys(i)){const a=this.dragOrder?.key===o?this.dragOrder:null;r[o]=a?a.ids.map(l=>i[o].find(c=>c.id===l)).filter(l=>!!l):t.arrange(o,i[o],l=>l.id)}return r}canAddTo(t){const e=this.src.caps;return t==="music"||t==="radio"?e.editFavorites&&e.search:t==="playlists"?e.editPlaylists:!1}header(t,e,s,i){const r=this.store,o=r.homeLayout,a=o.hidden.includes(t),l=oi[t],c=!a&&o.order.filter(u=>!o.hidden.includes(u)).length===1;return n`<div class="shead">
      <div class="title2 ellipsis">${l}</div>
      ${this.editing?n`<button class="round" title="Move Up" aria-label="Move ${l} up" ?disabled=${e===0} @click=${()=>r.moveSection(t,-1)}>
              ${p(h.up,18)}
            </button>
            <button class="round" title="Move Down" aria-label="Move ${l} down" ?disabled=${e===s-1} @click=${()=>r.moveSection(t,1)}>
              ${p(h.down,18)}
            </button>
            <button
              class="round ${a?"":"active"}"
              title=${a?"Show on Home":"Hide from Home"}
              aria-label=${a?`Show ${l}`:`Hide ${l}`}
              aria-pressed=${!a}
              ?disabled=${c}
              @click=${()=>r.toggleSectionHidden(t)}
            >
              ${p(a?h.eyeOff:h.eye,18)}
            </button>`:d}
      ${i&&this.editing?n`<button class="capsule done" @click=${()=>this.setEditing(!1)}>Done</button>`:d}
    </div>`}addTile(t){return t==="playlists"?n`<button
        class="add"
        data-nodrag
        @click=${e=>this.openPopover({kind:"prompt",heading:"New Playlist",placeholder:"Playlist name",confirmLabel:"Create",run:s=>this.store.createPlaylist(s)},e.currentTarget.querySelector(".ph")??e.currentTarget)}
      >
        <div class="ph">${p(h.plus,30)}</div>
        <div class="t">New Playlist</div>
      </button>`:n`<button class="add" data-nodrag title="Search for music, then choose Add to Favorites" @click=${()=>Qr(this)}>
      <div class="ph">${p(h.favoriteAdd,30)}</div>
      <div class="t">Add</div>
    </button>`}grid(t,e,s){const i=this.width<420?Math.min(s,Math.floor((this.width-18)/2)-1):s;return n`<div class="grid" style="--min:${i}px" data-key=${t} @pointerdown=${this.onPointerDown} @keydown=${this.onKeyDown}>
      ${Jt(e,r=>r.id,r=>n`<so-tile data-id=${r.id} .store=${this.store} .item=${r} ?editing=${this.editing}></so-tile>`)}
      ${this.editing&&this.canAddTo(t)?this.addTile(t):d}
    </div>`}inputChips(t){const e=this.store,s=this.editing,i=e.source.caps.editFavorites;return n`<div class="chips" data-key="inputs" @pointerdown=${this.onPointerDown} @keydown=${this.onKeyDown}>
      ${Jt(t,r=>r.id,r=>n`<span class="chip" data-id=${r.id}>
          ${s&&i?n`<span
                class="badge"
                role="button"
                data-nodrag
                title="Remove from Favorites"
                aria-label="Remove ${r.title} from Favorites"
                @click=${o=>{const a=e.favorites.filter(l=>ke(l)&&l.title===r.title);this.openPopover(_t(e,a),o.currentTarget)}}
                >${p(h.minus,14)}</span
              >`:d}
          <button class="capsule" title=${s?`Drag to reorder ${r.title}`:`Play ${r.title}`} @click=${()=>!s&&e.playItem(r)}>
            ${p(h.input,17)} ${r.title.replace("Audio Component: ","")}
          </button>
        </span>`)}
    </div>`}render(){const t=this.store,e=this.sections(),s=t.homeLayout,i=this.editing;if(!t.visibleFavorites.length&&!t.playlists.length&&!i){const a=t.source.caps.search&&t.source.caps.editFavorites;return n`<div class="empty" ?data-hold=${t.libraryLoaded&&t.source.caps.editPlaylists} @pointerdown=${this.onPointerDown}>
        ${p(h.star,40)}
        <div class="headline" style="color:var(--so-text)">${t.libraryLoaded?"No Favorites Yet":"Loading…"}</div>
        ${t.libraryLoaded?n`<div>${a?"Search for music and choose “Add to Favorites”.":"Add favorites in the Sonos app; they appear here."}</div>`:d}
      </div>`}const r=s.order.filter(a=>!i&&s.hidden.includes(a)||a==="playlists"&&!t.source.caps.playlists?!1:e[a].length>0||i&&this.canAddTo(a));if(!r.length)return n`<div class="allhidden" data-hold @pointerdown=${this.onPointerDown}>Nothing to show. Press and hold here to edit Home.</div>`;const o={music:150,radio:130,playlists:130,inputs:0};return n`<div class=${i?"editing":""} style="display:contents">
      ${r.map((a,l)=>n`<section class=${i&&s.hidden.includes(a)?"off":""}>
          ${this.header(a,s.order.indexOf(a),s.order.length,l===0)}
          ${a==="inputs"?this.inputChips(e[a]):this.grid(a,e[a],o[a])}
        </section>`)}
      ${i?n`<div class="hint">Drag tiles to reorder them. Hidden sections only show while editing.</div>`:d}
    </div>`}target(t){let e=null,s=null;for(const i of t.composedPath())if(i instanceof HTMLElement){if(i.hasAttribute("data-nodrag"))return null;if(!e&&i.hasAttribute("data-hold"))return{el:i,key:"music",id:""};if(!e&&i.dataset.id&&(e=i),e&&i.dataset.key){s=i.dataset.key;break}}return e&&s?{el:e,key:s,id:e.dataset.id}:null}ids(t){return this.sections()[t].map(e=>e.id)}lift(){const t=this.drag;if(!t||t.active||!this.editing||!t.id)return;t.active=!0,t.el.classList.add("lifted"),navigator.vibrate?.(8);const e=this.ids(t.key);this.dragOrder={key:t.key,ids:e,start:e}}place(){const t=this.drag;if(!t?.active)return;const e=t.x-t.x0-(t.el.offsetLeft-t.ox),s=t.y-t.y0-(t.el.offsetTop-t.oy);t.el.style.transform=`translate(${e}px, ${s}px)`}recordFlip(t){this.flip=new Map([...t.querySelectorAll(":scope > [data-id]")].map(e=>[e,e.getBoundingClientRect()]))}updated(t){super.updated(t),this.place();const e=this.flip;if(this.flip=void 0,!!e)for(const[s,i]of e){if(s===this.drag?.el)continue;const r=s.getBoundingClientRect(),o=i.left-r.left,a=i.top-r.top;(o||a)&&s.animate([{transform:`translate(${o}px, ${a}px)`},{transform:"none"}],{duration:220,easing:"cubic-bezier(0.2, 0.9, 0.3, 1)"})}}endDrag(t){const e=this.drag;if(window.removeEventListener("pointermove",this.onPointerMove),window.removeEventListener("pointerup",this.onPointerUp),window.removeEventListener("pointercancel",this.onPointerCancel),!e)return;clearTimeout(e.timer),this.drag=void 0,e.el.classList.remove("lifted"),e.el.style.transform="";const s=this.dragOrder;e.active&&s&&(t&&s.ids.join(`
`)!==s.start?.join(`
`)&&this.store.setTileOrder(s.key,s.ids),this.dragOrder=null,this.swallowClick=!0),this.swallowClick&&setTimeout(()=>this.swallowClick=!1,400)}};ue.styles=[C,w`
      :host {
        display: flex;
        flex-direction: column;
        gap: 32px;
      }
      section {
        display: flex;
        flex-direction: column;
        gap: 14px;
      }
      .shead {
        display: flex;
        align-items: center;
        gap: 6px;
        min-height: 30px;
      }
      .shead .title2 {
        flex: 1;
        min-width: 0;
      }
      .shead .round {
        width: 30px;
        height: 30px;
      }
      .done {
        margin-left: 6px;
        background: var(--so-accent);
        color: white;
        border-color: transparent;
        font-weight: 600;
      }
      .done:hover {
        background: color-mix(in srgb, var(--so-accent) 85%, white) !important;
      }
      .grid,
      .chips,
      [data-hold] {
        -webkit-touch-callout: none;
        -webkit-user-select: none;
        user-select: none;
      }
      section.off .title2,
      section.off .grid,
      section.off .chips {
        opacity: 0.35;
        filter: saturate(0.4);
      }
      .grid {
        position: relative;
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(var(--min), 1fr));
        gap: 22px 18px;
      }
      .editing .grid,
      .editing .chips {
        touch-action: pan-y;
      }
      .lifted {
        position: relative;
        z-index: 5;
        transition: none !important;
        filter: drop-shadow(0 14px 24px rgba(0, 0, 0, 0.45));
        scale: 1.06;
        cursor: grabbing !important;
      }
      .add {
        display: flex;
        flex-direction: column;
        gap: 6px;
        text-align: left;
        min-width: 0;
      }
      .add .ph {
        aspect-ratio: 1;
        border-radius: 12px;
        border: 1.5px dashed rgba(255, 255, 255, 0.3);
        display: grid;
        place-items: center;
        color: var(--so-secondary);
        transition:
          background 0.15s,
          color 0.15s;
      }
      .add:hover .ph {
        background: var(--so-fill);
        color: var(--so-text);
      }
      .add .t {
        font-size: 14px;
        font-weight: 500;
      }
      .chips {
        position: relative;
        display: flex;
        flex-wrap: wrap;
        gap: 10px;
      }
      .chips .capsule {
        height: 36px;
        padding: 0 14px;
        font-size: 14px;
      }
      .chip {
        position: relative;
        -webkit-touch-callout: none;
        -webkit-user-select: none;
        user-select: none;
      }
      .editing .chip .capsule {
        cursor: grab;
      }
      .chip .badge {
        position: absolute;
        top: -8px;
        left: -8px;
        z-index: 1;
        width: 22px;
        height: 22px;
        border-radius: 50%;
        display: grid;
        place-items: center;
        background: rgba(70, 70, 80, 0.92);
        border: 0.5px solid rgba(255, 255, 255, 0.25);
        box-shadow: 0 2px 6px rgba(0, 0, 0, 0.35);
      }
      .chip .badge:hover {
        background: #ff453a;
      }
      .hint {
        font-size: 13px;
        color: var(--so-secondary);
        margin-top: -20px;
      }
      .empty {
        display: grid;
        place-items: center;
        text-align: center;
        gap: 8px;
        padding: 60px 20px;
        color: var(--so-secondary);
      }
      .empty .icon {
        width: 40px;
        height: 40px;
        opacity: 0.6;
      }
      .allhidden {
        display: flex;
        align-items: center;
        gap: 10px;
        color: var(--so-secondary);
        font-size: 14px;
      }
    `];I([f({type:Number})],ue.prototype,"width",2);I([y()],ue.prototype,"editing",2);I([y()],ue.prototype,"dragOrder",2);ue=I([k("so-home")],ue);var Yr=Object.defineProperty,Xr=Object.getOwnPropertyDescriptor,Je=(t,e,s,i)=>{for(var r=i>1?void 0:i?Xr(e,s):e,o=t.length-1,a;o>=0;o--)(a=t[o])&&(r=(i?a(e,s,r):a(r))||r);return i&&r&&Yr(e,s,r),r};let me=class extends M{constructor(){super(...arguments),this.menu=!1,this.saving=!1,this.selected=null,this.pointer="",this.scrolled=!1}row(t,e,s){const i=t.position===e,r=e!=null&&t.position<e,o=this.src.caps.queueDetails,a=()=>this.store.playQueue(t.position);return n`<div class="row ${i?"current":""} ${r?"past":""} ${this.selected===t.position?"selected":""}" role="button" tabindex="0"
      title=${t.title}
      @pointerdown=${l=>this.pointer=l.pointerType}
      @click=${()=>this.pointer==="mouse"?this.selected=t.position:a()}
      @dblclick=${()=>this.pointer==="mouse"&&a()}
      @keydown=${l=>l.key==="Enter"&&a()}>
      <div class="thumb">
        <so-artwork .url=${this.src.artUrl(t.artUrl)} .seed=${o?void 0:t.album??t.title} radius="5"></so-artwork>
        ${i?n`<div class="over"><span class="eq-bars ${s?"on":""}"><i></i><i></i><i></i></span></div>`:n`<span class="hplay" title="Play ${t.title}" @click=${l=>{l.stopPropagation(),a()}} @dblclick=${l=>l.stopPropagation()}>${p(h.play,16)}</span>`}
      </div>
      <div class="meta2">
        <span class="t ellipsis">${t.title}</span>
        ${t.artist?n`<span class="caption secondary ellipsis">${t.artist}</span>`:d}
      </div>
      ${t.durationSecs>0?n`<span class="dur">${E(t.durationSecs)}</span>`:d}
      <button class="rm" title="Remove from Queue" aria-label="Remove ${t.title}" @click=${l=>{l.stopPropagation(),this.store.removeFromQueue(t.position)}}>${p(h.close,16)}</button>
    </div>`}render(){const t=this.store,e=t.selectedGroup,s=t.queue,i=e?.source==="queue"?e.queuePosition:null,r=s.reduce((o,a)=>o+a.durationSecs,0);return n`
      <header>
        <div class="meta">
          <div class="h">Up Next</div>
          ${e?n`<div class="caption secondary ellipsis">${e.name}</div>`:d}
        </div>
        <button class="round" title="Queue options" aria-expanded=${this.menu} @click=${()=>this.menu=!this.menu}>${p(h.more,18)}</button>
        ${this.menu&&e?n`<div class="menu" @click=${()=>this.menu=!1}>
              ${this.src.caps.crossfade?n`<button ?disabled=${e.source!=="queue"} @click=${()=>t.setCrossfade(e,!e.crossfade)}>${e.crossfade?"✓ ":""}Crossfade</button>`:d}
              ${this.src.caps.editPlaylists?n`<button ?disabled=${!s.length} @click=${()=>this.saving=!0}>Save Queue as Playlist…</button>`:d}
              <button class="destructive" style="color:#ff6961" ?disabled=${!s.length} @click=${()=>t.clearQueue()}>Clear Queue</button>
            </div>`:d}
      </header>
      ${this.saving?n`<so-prompt
            class="save"
            heading="Save Queue as Playlist"
            placeholder="Playlist name"
            confirmLabel="Save"
            @submit=${o=>{this.saving=!1,t.saveQueueAsPlaylist(o.detail)}}
            @cancel=${()=>this.saving=!1}
          ></so-prompt>`:d}
      ${s.length===0?n`<div class="empty">${p(h.playlist,36)}<div class="headline" style="color:var(--so-text)">Queue Is Empty</div><div>Play a favorite or playlist to fill it.</div></div>`:n`<div class="list scroll">${s.map(o=>this.row(o,i,!!e&&te(e)))}</div>
            <footer>${s.length} ${s.length===1?"song":"songs"}${r>0?` · ${E(r)}`:""}</footer>`}
    `}updated(){if(this.scrolled)return;const t=this.renderRoot.querySelector(".list"),e=this.renderRoot.querySelector(".row.current");t&&e&&(t.scrollTop=Math.max(0,e.offsetTop-t.clientHeight/2+e.offsetHeight/2),this.scrolled=!0)}};me.styles=[C,w`
      :host {
        display: flex;
        flex-direction: column;
        min-height: 0;
        max-height: inherit;
      }
      header {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 14px 16px 8px;
        position: relative;
      }
      header .meta {
        flex: 1;
        min-width: 0;
      }
      .h {
        font-size: 19px;
        font-weight: 700;
      }
      .menu {
        position: absolute;
        right: 12px;
        top: 46px;
        z-index: 2;
        min-width: 200px;
        padding: 6px;
        border-radius: 12px;
        background: rgba(44, 44, 52, 0.96);
        border: 0.5px solid var(--so-hairline);
        box-shadow: 0 10px 30px rgba(0, 0, 0, 0.4);
        display: flex;
        flex-direction: column;
      }
      .menu button {
        text-align: left;
        padding: 8px 10px;
        border-radius: 8px;
        font-size: 14px;
      }
      .menu button:hover:not(:disabled) {
        background: var(--so-accent);
        color: white;
      }
      .save {
        margin: 0 10px 8px;
        border-radius: 14px;
        background: var(--so-fill);
      }
      .list {
        position: relative;
        flex: 1;
        min-height: 0;
        padding: 0 6px;
      }
      .row {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 5px 8px;
        border-radius: 10px;
        width: 100%;
        text-align: left;
      }
      .row:hover {
        background: rgba(255, 255, 255, 0.05);
      }
      .row.current {
        background: rgba(255, 255, 255, 0.1);
      }
      .row {
        cursor: default;
        -webkit-user-select: none;
        user-select: none;
      }
      .row.selected {
        background: rgba(255, 255, 255, 0.16);
      }
      .thumb .hplay {
        position: absolute;
        inset: 0;
        border-radius: 5px;
        background: rgba(0, 0, 0, 0.45);
        display: grid;
        place-items: center;
        color: white;
        opacity: 0;
        transition: opacity 0.15s;
        cursor: pointer;
      }
      .row:hover .hplay {
        opacity: 1;
      }
      @media (hover: none) {
        .thumb .hplay {
          display: none;
        }
      }
      .thumb {
        position: relative;
        width: 34px;
        flex: none;
      }
      .thumb .over {
        position: absolute;
        inset: 0;
        border-radius: 5px;
        background: rgba(0, 0, 0, 0.45);
        display: grid;
        place-items: center;
        color: white;
      }
      .meta2 {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;
      }
      .t {
        font-size: 14px;
      }
      .current .t {
        font-weight: 600;
      }
      .past .t {
        color: var(--so-secondary);
      }
      .dur {
        font-size: 12px;
        color: var(--so-tertiary);
        font-variant-numeric: tabular-nums;
      }
      .rm {
        width: 26px;
        height: 26px;
        border-radius: 50%;
        display: grid;
        place-items: center;
        color: var(--so-secondary);
        opacity: 0;
        flex: none;
      }
      .row:hover .rm,
      .rm:focus-visible {
        opacity: 1;
      }
      @media (hover: none) {
        .rm {
          opacity: 0.7;
        }
      }
      .rm:hover {
        background: var(--so-fill);
        color: var(--so-text);
      }
      footer {
        padding: 10px 16px 12px;
        font-size: 12px;
        color: var(--so-secondary);
      }
      .empty {
        padding: 40px 20px 50px;
        text-align: center;
        color: var(--so-secondary);
        display: grid;
        gap: 6px;
        justify-items: center;
      }
    `];Je([y()],me.prototype,"menu",2);Je([y()],me.prototype,"saving",2);Je([y()],me.prototype,"selected",2);me=Je([k("so-queue")],me);var Jr=Object.defineProperty,eo=Object.getOwnPropertyDescriptor,Mt=(t,e,s,i)=>{for(var r=i>1?void 0:i?eo(e,s):e,o=t.length-1,a;o>=0;o--)(a=t[o])&&(r=(i?a(e,s,r):a(r))||r);return i&&r&&Jr(e,s,r),r};let Se=class extends M{constructor(){super(...arguments),this.width=1e3,this.height=600}render(){const t=this.store.selectedGroup;if(!t)return d;const e=t.track,s=!(this.width>700&&this.height<900)||this.width<700,i=Math.max(140,Math.min(s?Math.min(this.width*.7,this.height*.5):Math.min(this.height*.68,this.width*.42),440)),r=e?.album??e?.station,o=t.nextTrack,a=t.source==="radio"?e?.station??"Radio":t.source==="tv"?"TV":t.source==="lineIn"?"Line-In":t.source==="queue"&&t.queueLength>0?`Track ${t.queuePosition} of ${t.queueLength}`:"";return n`<div class="wrap ${s?"stack":""}">
      <so-artwork
        class="art ${te(t)?"":"paused"}"
        style="width:${i}px"
        .url=${this.src.artUrl(e?.artUrl)}
        .icon=${At(t.source)}
        .seed=${e?.station??e?.title}
        radius="22"
      ></so-artwork>
      <div class="info">
        <div class="title">${e?.title||"Nothing Playing"}</div>
        ${e?.artist?n`<div class="artist ellipsis">${e.artist}</div>`:d}
        ${r&&r!==e?.title&&r!==e?.artist?n`<div class="album ellipsis">${r}</div>`:d}
        ${t.playingFrom?n`<div class="from ellipsis">Playing from ${t.playingFrom.kind} · ${t.playingFrom.title}</div>`:d}
        ${a&&a!==r?n`<div class="source">${t.name} · ${a}</div>`:n`<div class="source">${t.name}</div>`}
        ${o&&t.source==="queue"&&o.title?n`<div class="next glass">
              <so-artwork .url=${this.src.artUrl(o.artUrl)} radius="5"></so-artwork>
              <div style="min-width:0">
                <div class="l">Up Next</div>
                <div class="v ellipsis">${[o.title,o.artist].filter(Boolean).join(" · ")}</div>
              </div>
            </div>`:d}
      </div>
    </div>`}};Se.styles=[C,w`
      :host {
        display: flex;
        align-items: center;
        justify-content: center;
        height: 100%;
        padding: 24px;
      }
      .wrap {
        display: flex;
        align-items: center;
        gap: 44px;
      }
      .wrap.stack {
        flex-direction: column;
        gap: 26px;
        text-align: center;
      }
      .art {
        flex: none;
        border-radius: 22px;
        box-shadow: 0 16px 50px rgba(0, 0, 0, 0.4);
        transition: transform 0.5s cubic-bezier(0.3, 1.4, 0.6, 1);
      }
      .art.paused {
        transform: scale(0.92);
      }
      .info {
        display: flex;
        flex-direction: column;
        gap: 6px;
        max-width: 440px;
        min-width: 0;
      }
      .stack .info {
        align-items: center;
      }
      .title {
        font-size: clamp(22px, 3.2vw, 30px);
        font-weight: 700;
        line-height: 1.15;
        display: -webkit-box;
        -webkit-line-clamp: 2;
        -webkit-box-orient: vertical;
        overflow: hidden;
      }
      .artist {
        font-size: 19px;
        color: rgba(255, 255, 255, 0.78);
      }
      .album {
        font-size: 14px;
        color: rgba(255, 255, 255, 0.55);
      }
      .from {
        margin-top: 4px;
        font-size: 14px;
        font-weight: 500;
        color: rgba(255, 255, 255, 0.72);
      }
      .source {
        margin-top: 6px;
        font-size: 12px;
        color: rgba(255, 255, 255, 0.5);
      }
      .next {
        margin-top: 16px;
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 8px 12px 8px 8px;
        border-radius: 12px;
        max-width: 100%;
        text-align: left;
      }
      .next so-artwork {
        width: 30px;
      }
      .next .l {
        font-size: 11px;
        font-weight: 600;
        color: rgba(255, 255, 255, 0.5);
      }
      .next .v {
        font-size: 12px;
        color: rgba(255, 255, 255, 0.85);
      }
    `];Mt([f({type:Number})],Se.prototype,"width",2);Mt([f({type:Number})],Se.prototype,"height",2);Se=Mt([k("so-now-playing")],Se);var to=Object.defineProperty,so=Object.getOwnPropertyDescriptor,ve=(t,e,s,i)=>{for(var r=i>1?void 0:i?so(e,s):e,o=t.length-1,a;o>=0;o--)(a=t[o])&&(r=(i?a(e,s,r):a(r))||r);return i&&r&&to(e,s,r),r};let F=class extends S{constructor(){super(...arguments),this.heading="",this.tile=140,this.canLeft=!1,this.canRight=!1}connectedCallback(){super.connectedCallback(),this.resize=new ResizeObserver(()=>this.measure())}disconnectedCallback(){super.disconnectedCallback(),this.resize?.disconnect()}firstUpdated(){this.resize?.observe(this.scroller),this.measure()}measure(){const t=this.scroller;t&&(this.canLeft=t.scrollLeft>2,this.canRight=t.scrollLeft+t.clientWidth<t.scrollWidth-2)}page(t){const e=this.scroller;e.scrollBy({left:t*Math.max(e.clientWidth-this.tile,this.tile)})}render(){const t=this.canLeft||this.canRight;return n`
      ${this.heading||t?n`<div class="head">
            <div class="headline ellipsis">${this.heading}</div>
            ${t?n`<button class="round nav" title="Back" aria-label="Scroll back" ?disabled=${!this.canLeft} @click=${()=>this.page(-1)}>${p(h.left,18)}</button>
                  <button class="round nav" title="More" aria-label="Scroll forward" ?disabled=${!this.canRight} @click=${()=>this.page(1)}>${p(h.right,18)}</button>`:d}
          </div>`:d}
      <div
        class="scroller ${this.canLeft?"l":""} ${this.canRight?"r":""}"
        style="--tile:${this.tile}px"
        @scroll=${()=>this.measure()}
      >
        <slot @slotchange=${()=>requestAnimationFrame(()=>this.measure())}></slot>
      </div>
    `}};F.styles=[C,w`
      :host {
        display: flex;
        flex-direction: column;
        gap: 12px;
        min-width: 0;
      }
      .head {
        display: flex;
        align-items: center;
        gap: 6px;
        min-height: 28px;
      }
      .head .headline {
        flex: 1;
        min-width: 0;
      }
      .nav {
        width: 28px;
        height: 28px;
        transition:
          opacity 0.2s,
          background 0.15s;
      }
      .nav[disabled] {
        opacity: 0.3;
        pointer-events: none;
      }
      .scroller {
        display: grid;
        grid-auto-flow: column;
        grid-auto-columns: var(--tile, 140px);
        gap: 16px;
        overflow-x: auto;
        overscroll-behavior-x: contain;
        scroll-behavior: smooth;
        scroll-snap-type: x proximity;
        scrollbar-width: none;
        --fade-l: 0px;
        --fade-r: 0px;
        mask-image: linear-gradient(to right, transparent 0, #000 var(--fade-l), #000 calc(100% - var(--fade-r)), transparent 100%);
        -webkit-mask-image: linear-gradient(to right, transparent 0, #000 var(--fade-l), #000 calc(100% - var(--fade-r)), transparent 100%);
      }
      .scroller::-webkit-scrollbar {
        display: none;
      }
      .scroller.l {
        --fade-l: 36px;
      }
      .scroller.r {
        --fade-r: 48px;
      }
      ::slotted(*) {
        scroll-snap-align: start;
      }
    `];ve([f()],F.prototype,"heading",2);ve([f({type:Number})],F.prototype,"tile",2);ve([y()],F.prototype,"canLeft",2);ve([y()],F.prototype,"canRight",2);ve([cs(".scroller")],F.prototype,"scroller",2);F=ve([k("so-strip")],F);var io=Object.defineProperty,Ls=(t,e,s,i)=>{for(var r=void 0,o=t.length-1,a;o>=0;o--)(a=t[o])&&(r=a(e,s,r)||r);return r&&io(e,s,r),r};const ro=t=>t.kind==="track"||t.kind==="station",_s=w`
  .tracks {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
    gap: 2px 18px;
  }
  .mgrid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(var(--min, 150px), 1fr));
    gap: 22px 18px;
  }
  .mtile {
    display: flex;
    flex-direction: column;
    gap: 6px;
    text-align: left;
    min-width: 0;
    transition: transform 0.3s cubic-bezier(0.3, 1.5, 0.6, 1);
  }
  .mtile:hover {
    transform: scale(1.03);
  }
  .mtile .t {
    font-size: 14px;
    font-weight: 500;
  }
  .mtile .s {
    font-size: 12px;
    color: var(--so-secondary);
    margin-top: -4px;
  }
  .round-art so-artwork {
    border-radius: 50%;
    overflow: hidden;
  }
  .round-art .t {
    text-align: center;
  }
  .trow {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 6px 8px;
    border-radius: 10px;
    text-align: left;
    width: 100%;
    cursor: default;
    -webkit-user-select: none;
    user-select: none;
  }
  .trow:hover {
    background: rgba(255, 255, 255, 0.06);
  }
  .trow.selected {
    background: rgba(255, 255, 255, 0.13);
  }
  .trow .art {
    position: relative;
    width: 40px;
    flex: none;
  }
  .trow so-artwork {
    width: 40px;
  }
  /* One-click play on the artwork (a click on the row only selects it with a mouse). */
  .hplay {
    position: absolute;
    inset: 0;
    border-radius: 6px;
    display: grid;
    place-items: center;
    background: rgba(0, 0, 0, 0.45);
    color: white;
    opacity: 0;
    transition: opacity 0.15s;
    cursor: pointer;
  }
  .trow:hover .hplay {
    opacity: 1;
  }
  @media (hover: none) {
    .hplay {
      display: none;
    }
  }
  .trow .meta {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
  }
  .browse-head {
    display: flex;
    align-items: center;
    gap: 16px;
  }
  .browse-head so-artwork {
    width: 96px;
  }
  /* Phones: leave the title room. */
  @container (max-width: 480px) {
    .browse-head {
      gap: 10px;
    }
    .browse-head so-artwork {
      width: 56px;
    }
  }
  .spinner {
    width: 22px;
    height: 22px;
    border-radius: 50%;
    border: 2.5px solid rgba(255, 255, 255, 0.2);
    border-top-color: white;
    animation: spin 0.8s linear infinite;
  }
  @keyframes spin {
    to {
      transform: rotate(1turn);
    }
  }
  .center {
    display: grid;
    place-items: center;
    padding: 40px;
  }
`;class et extends M{constructor(){super(...arguments),this.stack=[],this.selected=null,this.pointer=""}async open(e){if(!e.canBrowse||ro(e)){this.store.playMedia(e,"playNow");return}this.stack=[...this.stack,{item:e,children:null}];try{const s=await this.src.browse(e.serviceId,e.id);this.stack=this.stack.map(i=>i.item===e?{...i,children:s}:i)}catch(s){this.store.report(s),this.stack=this.stack.filter(i=>i.item!==e)}}menu(e,s){e.preventDefault(),e.stopPropagation(),s.canPlay&&this.openPopover({kind:"media",item:s},e.currentTarget)}songClick(e){e.kind==="track"&&this.pointer==="mouse"?this.selected=`${e.serviceId}:${e.id}`:this.open(e)}songDoubleClick(e){e.kind==="track"&&this.pointer==="mouse"&&this.open(e)}tile(e){const s=e.kind==="artist";return n`<button
      class="mtile ${s?"round-art":""}"
      title=${e.title}
      @pointerdown=${i=>this.pointer=i.pointerType}
      @click=${()=>this.songClick(e)}
      @dblclick=${()=>this.songDoubleClick(e)}
      @contextmenu=${i=>this.menu(i,e)}
    >
      <so-artwork .url=${this.src.artUrl(e.artUrl)} .icon=${nt(e.kind)} .seed=${e.title} radius=${s?999:12}></so-artwork>
      <div class="t ellipsis">${e.title}</div>
      ${e.subtitle&&!s?n`<div class="s ellipsis">${e.subtitle}</div>`:d}
    </button>`}trackRow(e){const s=`${e.serviceId}:${e.id}`;return n`<div
      class="trow ${this.selected===s?"selected":""}"
      role="button"
      tabindex="0"
      aria-selected=${this.selected===s}
      title=${e.title}
      @pointerdown=${i=>this.pointer=i.pointerType}
      @click=${()=>this.songClick(e)}
      @dblclick=${()=>this.songDoubleClick(e)}
      @keydown=${i=>{(i.key==="Enter"||i.key===" ")&&(i.preventDefault(),this.open(e))}}
      @contextmenu=${i=>this.menu(i,e)}
    >
      <div class="art">
        <so-artwork .url=${this.src.artUrl(e.artUrl)} .icon=${nt(e.kind)} radius="6"></so-artwork>
        <span
          class="hplay"
          title="Play ${e.title}"
          @click=${i=>{i.stopPropagation(),this.open(e)}}
          @dblclick=${i=>i.stopPropagation()}
          >${p(h.play,20)}</span
        >
      </div>
      <div class="meta">
        <span class="ellipsis" style="font-size:14px">${e.title}</span>
        <span class="caption secondary ellipsis">${[e.subtitle,e.album].filter(Boolean).join(" · ")}</span>
      </div>
      ${e.durationSecs?n`<span class="caption tertiary mono">${E(e.durationSecs)}</span>`:d}
    </div>`}items(e,s=""){const i=e.filter(o=>o.kind==="track"),r=e.filter(o=>o.kind!=="track");return n`${r.length?n`<so-strip .heading=${s}>${r.map(o=>this.tile(o))}</so-strip>`:d}
    ${i.length?n`${!r.length&&s?n`<div class="headline">${s}</div>`:d}
          <div class="tracks">${i.map(o=>this.trackRow(o))}</div>`:d}`}grid(e,s=150){const i=e.filter(o=>o.kind==="track"),r=e.filter(o=>o.kind!=="track");return n`${r.length?n`<div class="mgrid" style="--min:${s}px">${r.map(o=>this.tile(o))}</div>`:d}
    ${i.length?n`<div class="tracks">${i.map(o=>this.trackRow(o))}</div>`:d}`}browseView(){const e=this.stack[this.stack.length-1],s=e.item;return n`<div class="browse-head">
        <button class="round" title="Back" @click=${()=>this.stack=this.stack.slice(0,-1)}>${p(h.back,18)}</button>
        <so-artwork
          .url=${this.src.artUrl(s.artUrl)}
          .icon=${nt(s.kind)}
          .seed=${s.title}
          radius=${s.kind==="artist"?999:12}
          style=${s.kind==="artist"?"border-radius:50%;overflow:hidden":""}
        ></so-artwork>
        <div style="min-width:0;flex:1">
          <div class="title2 ellipsis">${s.title}</div>
          ${s.subtitle?n`<div class="secondary ellipsis">${s.subtitle}</div>`:d}
        </div>
        ${s.canPlay?n`<button class="capsule prominent" @click=${()=>this.store.playMedia(s,"playNow")}>${p(h.play,16)} Play</button>
              <button class="round" title="More" @click=${i=>this.menu(i,s)}>${p(h.more,18)}</button>`:d}
      </div>
      ${e.children==null?n`<div class="center"><div class="spinner"></div></div>`:this.items(e.children)}`}}Ls([y()],et.prototype,"stack");Ls([y()],et.prototype,"selected");var oo=Object.defineProperty,ao=Object.getOwnPropertyDescriptor,z=(t,e,s,i)=>{for(var r=i>1?void 0:i?ao(e,s):e,o=t.length-1,a;o>=0;o--)(a=t[o])&&(r=(i?a(e,s,r):a(r))||r);return i&&r&&oo(e,s,r),r};let j=class extends et{constructor(){super(...arguments),this.query="",this.sections=null,this.loading=!1,this.error=null,this.linking=null,this.serial=0,this.revision=0,this.categories=new Map}get service(){const t=this.store.services.filter(s=>s.linked||s.needsSignIn),e=Number(this.store.pref("searchService"));return t.find(s=>s.id===e)??t.find(s=>s.linked)??t[0]}willUpdate(t){t.has("query")&&(this.stack=[],this.schedule())}connectedCallback(){super.connectedCallback(),this.revision=this.store.mediaRevision,this.schedule()}updated(){this.store.mediaRevision!==this.revision&&(this.revision=this.store.mediaRevision,this.stack=[],this.schedule())}schedule(){clearTimeout(this.debounce),this.debounce=window.setTimeout(()=>this.run(),300)}async run(){const t=this.query.trim(),e=this.service,s=++this.serial;if(!t||!e||!e.linked){this.sections=null;return}this.loading=!0;try{let i=this.categories.get(e.id);i||(i=await this.src.searchCategories(e.id),this.categories.set(e.id,i));let r=null;const o=await Promise.all(i.map(l=>this.src.search(e.id,l.id,t,16).catch(c=>(r??=c,[]))));if(s!==this.serial)return;const a=i.map((l,c)=>({category:l,items:o[c]})).filter(l=>l.items.length);if(!a.length&&r)throw r;this.sections=a,this.error=null}catch(i){s===this.serial&&(this.error=i instanceof Error?i.message:String(i))}finally{s===this.serial&&(this.loading=!1)}}pick(t){this.store.save("searchService",String(t.id)),this.sections=null,this.requestUpdate(),this.schedule()}async connect(t){try{const e=await this.src.beginLink(t.id);this.linking=e,window.open(e.url,"_blank","noopener");for(let s=0;s<150&&this.linking===e;s++){if(await new Promise(i=>setTimeout(i,2e3)),this.linking!==e)return;if(await this.src.pollLink(e)){this.linking=null,await this.store.loadServices(),this.pick(t);return}}this.linking=null}catch(e){this.linking=null,this.store.report(e)}}render(){if(this.stack.length)return this.browseView();const t=this.store,e=this.query.trim().toLowerCase(),s=[...t.visibleFavorites,...t.playlists].filter(o=>o.title.toLowerCase().includes(e)),i=this.service,r=t.services.filter(o=>o.linked||o.needsSignIn);return n`
      <div class="head">
        <div class="title2">${i?.name??"Search"}</div>
        ${this.loading&&this.sections?n`<div class="spinner" style="width:16px;height:16px"></div>`:d}
        <span style="flex:1"></span>
        <div class="chips">
          ${r.map(o=>n`<button class="capsule ${o.id===i?.id?"active":""}" @click=${()=>this.pick(o)}>${o.name}${o.linked?"":" · Connect"}</button>`)}
        </div>
      </div>
      ${s.length?n`<section>
            <so-strip heading="In Your Sonos Favorites">${s.map(o=>n`<so-tile .store=${t} .item=${o}></so-tile>`)}</so-strip>
          </section>`:d}
      ${i&&!i.linked?n`<div class="card glass">
            <div class="headline">Connect ${i.name}</div>
            <div class="secondary" style="font-size:14px">Sign in once to search ${i.name} here. The sign-in is stored by the Sonora add-on.</div>
            ${this.linking?n`${this.linking.showCode?n`<div class="code">${this.linking.code}</div>`:d}
                  <div class="secondary" style="font-size:13px">Finish signing in on the page that opened…</div>
                  <div style="display:flex;gap:8px">
                    <a class="capsule" href=${this.linking.url} target="_blank" rel="noopener" style="text-decoration:none">${p(h.external,15)} Open Sign-In Page</a>
                    <button class="capsule" @click=${()=>this.linking=null}>Cancel</button>
                  </div>`:n`<button class="capsule prominent" @click=${()=>this.connect(i)}>Connect ${i.name}</button>`}
          </div>`:this.error?n`<div class="secondary">${p(h.alert,18)} ${this.error}</div>`:this.sections==null?e&&i?n`<div class="center"><div class="spinner"></div></div>`:d:this.sections.length===0?n`<div class="secondary">No results for “${this.query.trim()}”.</div>`:this.sections.map(o=>n`<section>${this.items(o.items,o.category.title)}</section>`)}
    `}};j.styles=[C,_s,w`
      :host {
        display: flex;
        flex-direction: column;
        gap: 26px;
      }
      .head {
        display: flex;
        align-items: center;
        gap: 12px;
        flex-wrap: wrap;
      }
      .chips {
        display: flex;
        gap: 8px;
        flex-wrap: wrap;
      }
      .chips .capsule {
        height: 28px;
        font-size: 12.5px;
      }
      section {
        display: flex;
        flex-direction: column;
        gap: 12px;
      }
      .card {
        padding: 20px;
        border-radius: var(--so-radius);
        display: flex;
        flex-direction: column;
        gap: 10px;
        align-items: flex-start;
        max-width: 520px;
      }
      .code {
        font-size: 26px;
        font-weight: 700;
        letter-spacing: 0.1em;
      }
    `];z([f()],j.prototype,"query",2);z([y()],j.prototype,"sections",2);z([y()],j.prototype,"loading",2);z([y()],j.prototype,"error",2);z([y()],j.prototype,"linking",2);j=z([k("so-search")],j);let He=class extends M{constructor(){super(...arguments),this.step="main"}go(t){this.store.playMedia(this.item,t),this.closePopover()}render(){const t=this.item,e=this.store,s=this.src.caps;switch(this.step){case"add":return n`<so-add-to-playlist .store=${e} .what=${t} @back=${()=>this.step="main"}></so-add-to-playlist>`;case"rename":return n`<so-prompt
          heading="Rename Playlist"
          .value=${t.title}
          confirmLabel="Rename"
          @submit=${a=>{e.renameServicePlaylist(t,a.detail),this.closePopover()}}
          @cancel=${()=>this.step="main"}
        ></so-prompt>`;case"delete":return n`<so-confirm
          heading="Delete “${t.title}”?"
          message="The playlist is deleted from your ${e.serviceName(t.serviceId)} account."
          confirmLabel="Delete Playlist"
          @confirm=${()=>{e.deleteServicePlaylist(t),this.closePopover()}}
          @cancel=${()=>this.step="main"}
        ></so-confirm>`}const i=t.kind==="station",r=(t.kind==="track"||t.kind==="album"||t.kind==="playlist")&&(s.editPlaylists||s.servicePlaylists),o=s.editFavorites||r||t.editable&&s.servicePlaylists;return n`<div class="head"><span class="ellipsis">${t.title}</span></div>
      ${i?n`<button class="item" @click=${()=>this.go("playNow")}>${p(h.play,18)} Play</button>`:n`<button class="item" @click=${()=>this.go("playNow")}>${p(h.play,18)} Play Now</button>
            <button class="item" @click=${()=>this.go("playNext")}>${p(h.playNext,18)} Play Next</button>
            <button class="item" @click=${()=>this.go("addToEnd")}>${p(h.addToQueue,18)} Add to Queue</button>
            <div class="divider"></div>
            <button class="item" @click=${()=>this.go("replaceQueue")}>${p(h.replace,18)} Replace Queue</button>`}
      ${o?n`<div class="divider"></div>`:d}
      ${s.editFavorites?n`<button class="item" @click=${()=>{e.addFavorite(t),this.closePopover()}}>${p(h.favoriteAdd,18)} Add to Favorites</button>`:d}
      ${r?n`<button class="item" @click=${()=>this.step="add"}>${p(h.addToQueue,18)} Add to Playlist…</button>`:d}
      ${t.editable&&s.servicePlaylists?n`<button class="item" @click=${()=>this.step="rename"}>${p(h.pencil,18)} Rename…</button>
            <button class="item destructive" @click=${()=>this.step="delete"}>${p(h.trash,18)} Delete Playlist</button>`:d}`}};He.styles=[C,Ve];z([f({attribute:!1})],He.prototype,"item",2);z([y()],He.prototype,"step",2);He=z([k("so-media-menu")],He);var no=Object.defineProperty,lo=Object.getOwnPropertyDescriptor,tt=(t,e,s,i)=>{for(var r=i>1?void 0:i?lo(e,s):e,o=t.length-1,a;o>=0;o--)(a=t[o])&&(r=(i?a(e,s,r):a(r))||r);return i&&r&&no(e,s,r),r};const vt={home:h.home,playlists:h.playlist,artists:h.artist,albums:h.album,songs:h.note};let ge=class extends et{constructor(){super(...arguments),this.page="playlists",this.width=1e3,this.refreshing=!1,this.revision=0}connectedCallback(){super.connectedCallback(),this.revision=this.store.mediaRevision}willUpdate(t){t.has("page")&&(this.stack=[]),this.store.mediaRevision!==this.revision&&(this.revision=this.store.mediaRevision,this.stack=[]);for(const e of this.store.libraryServices)this.page==="playlists"?this.store.loadServicePlaylists(e.id):this.store.loadCollectionItems(e.id,this.page)}async refresh(){const t=this.store;this.refreshing=!0;try{if(this.page==="playlists")await Promise.allSettled([t.loadLibrary(),...t.libraryServices.map(e=>t.servicePlaylists(e.id,!0))]);else{const e=this.page;await Promise.allSettled(t.libraryServices.map(s=>t.loadCollectionItems(s.id,e,!0)))}}finally{this.refreshing=!1}}min(t){return this.width<420?Math.min(t,Math.floor((this.width-18)/2)-1):t}header(t,e=d){return n`<div class="phead">
      <h1 class="ellipsis">${D[this.page]}</h1>
      ${t||this.refreshing?n`<div class="spinner small-spinner" aria-label="Loading"></div>`:d}
      <button class="round" title="Refresh" aria-label="Refresh ${D[this.page]}" ?disabled=${this.refreshing} @click=${()=>this.refresh()}>
        ${p(h.refresh,18)}
      </button>
      ${e}
    </div>`}newPlaylistRequest(t){const e=this.store;return t?{kind:"prompt",heading:`New ${t.name} Playlist`,placeholder:"Playlist name",confirmLabel:"Create",run:s=>e.createServicePlaylist(t.id,s)}:{kind:"prompt",heading:"New Sonos Playlist",placeholder:"Playlist name",confirmLabel:"Create",run:s=>e.createPlaylist(s)}}newPlaylistTargets(){const t=this.store,e=this.src.caps,s=e.editPlaylists?[void 0]:[];if(e.servicePlaylists&&this.src.createServicePlaylist)for(const i of t.libraryServices)t.servicePlaylistItems(i.id)?.length&&s.push(i);return s}newPlaylist(t){const e=t.currentTarget,s=this.newPlaylistTargets();if(s.length===1){this.openPopover(this.newPlaylistRequest(s[0]),e);return}const i=s.map(r=>({label:r?`New ${r.name} Playlist…`:"New Sonos Playlist…",icon:r?h.playlist:h.speaker,run:()=>this.openPopover(this.newPlaylistRequest(r),e)}));this.openPopover({kind:"actions",heading:"New Playlist",actions:i},e)}playlistsPage(){const t=this.store,e=this.src.caps,s=t.libraryServices,i=s.some(a=>t.servicePlaylistItems(a.id)===void 0),r=s.filter(a=>!!t.servicePlaylistItems(a.id)?.length),o=this.newPlaylistTargets().length>0;return n`${this.header(i,o?n`<button class="capsule" @click=${a=>this.newPlaylist(a)}>${p(h.plus,16)} New Playlist</button>`:d)}
      ${e.playlists?n`<section>
            <div class="shead"><div class="title2">Sonos Playlists</div></div>
            ${t.playlists.length||e.editPlaylists?n`<div class="sgrid" style="--min:${this.min(150)}px">
                  ${t.playlists.map(a=>n`<so-tile .store=${t} .item=${a} opens></so-tile>`)}
                  ${e.editPlaylists?n`<button
                        class="add"
                        @click=${a=>this.openPopover(this.newPlaylistRequest(),a.currentTarget.querySelector(".ph")??a.currentTarget)}
                      >
                        <div class="ph">${p(h.plus,30)}</div>
                        <div class="t">New Playlist</div>
                      </button>`:d}
                </div>`:n`<div class="note">${t.libraryLoaded?"No Sonos playlists yet.":"Loading…"}</div>`}
          </section>`:d}
      ${r.map(a=>{const l=t.servicePlaylistItems(a.id)??[];return n`<section>
          <div class="shead"><div class="title2 ellipsis">${a.name} Playlists</div></div>
          <div class="mgrid" style="--min:${this.min(150)}px">${l.map(c=>this.tile(c))}</div>
        </section>`})}`}collectionSection(t,e){const s=this.store,i=this.page,r=s.collectionFolder(t.id,i),o=s.collectionItems(t.id,i),a=s.collectionError(t.id,i),l=D[i].toLowerCase();let c;a?c=n`<div class="note">${p(h.alert,18)} ${a}</div>`:o?o.length?i==="songs"?c=n`<div class="tracks list">${o.map(m=>this.trackRow(m))}</div>`:c=this.grid(o,this.min(i==="artists"?130:150)):c=n`<div class="note">No ${l} in your ${t.name} library yet.</div>`:c=n`<div class="loading"><div class="spinner"></div></div>`;const u=r?.canPlay&&!!o?.length;return n`<section>
      ${e||u?n`<div class="shead">
            ${e?n`<div class="title2 ellipsis">${t.name}</div>`:n`<span style="flex:1"></span>`}
            ${u?n`<button class="capsule prominent" @click=${()=>s.playMedia(r,"playNow")}>${p(h.play,16)} Play All</button>
                  <button class="capsule" @click=${()=>s.playMedia(r,"addToEnd")}>${p(h.addToQueue,16)} Add to Queue</button>`:d}
          </div>`:d}
      ${c}
    </section>`}collectionPage(){const t=this.store,e=this.page,s=t.libraryServices,i=s.filter(c=>t.collectionFolder(c.id,e)),r=s.some(c=>t.collectionFolder(c.id,e)===void 0),o=r||i.some(c=>!t.collectionItems(c.id,e)&&!t.collectionError(c.id,e)),a=D[e];let l=d;return i.length||(l=!t.servicesLoaded||r?n`<div class="loading"><div class="spinner"></div></div>`:n`<div class="empty">
            ${p(vt[e],40)}
            <div class="headline" style="color:var(--so-text)">No ${a}</div>
            <div>
              ${s.length?`Your music services don't list your ${a.toLowerCase()}.`:`Connect a music service in Search to see your ${a.toLowerCase()} here.`}
            </div>
          </div>`),n`${this.header(o&&!!i.length)} ${l} ${i.map(c=>this.collectionSection(c,i.length>1))}`}render(){return this.stack.length?this.browseView():this.page==="playlists"?this.playlistsPage():this.collectionPage()}};ge.styles=[C,_s,w`
      :host {
        display: flex;
        flex-direction: column;
        gap: 32px;
      }
      .phead {
        display: flex;
        align-items: center;
        gap: 10px;
        min-height: 36px;
      }
      .phead h1 {
        margin: 0;
        font-size: 28px;
        font-weight: 700;
        letter-spacing: -0.02em;
        flex: 1;
        min-width: 0;
      }
      .phead .round {
        width: 32px;
        height: 32px;
      }
      section {
        display: flex;
        flex-direction: column;
        gap: 14px;
      }
      .shead {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
        min-height: 30px;
      }
      .shead .title2 {
        flex: 1;
        min-width: 0;
      }
      .tracks.list {
        grid-template-columns: minmax(0, 1fr);
      }
      /* Long lists: skip laying out and painting what is off screen. */
      .tracks.list .trow {
        content-visibility: auto;
        contain-intrinsic-size: auto 52px;
      }
      .mgrid .mtile {
        content-visibility: auto;
        contain-intrinsic-size: auto 210px;
      }
      .sgrid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(var(--min, 150px), 1fr));
        gap: 22px 18px;
      }
      .add {
        display: flex;
        flex-direction: column;
        gap: 6px;
        text-align: left;
        min-width: 0;
      }
      .add .ph {
        aspect-ratio: 1;
        border-radius: 12px;
        border: 1.5px dashed rgba(255, 255, 255, 0.3);
        display: grid;
        place-items: center;
        color: var(--so-secondary);
        transition:
          background 0.15s,
          color 0.15s;
      }
      .add:hover .ph {
        background: var(--so-fill);
        color: var(--so-text);
      }
      .add .t {
        font-size: 14px;
        font-weight: 500;
      }
      .note {
        color: var(--so-secondary);
        font-size: 14px;
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .loading {
        display: grid;
        place-items: center;
        min-height: 140px;
      }
      .empty {
        display: grid;
        place-items: center;
        text-align: center;
        gap: 8px;
        padding: 60px 20px;
        color: var(--so-secondary);
      }
      .empty .icon {
        opacity: 0.6;
      }
      .small-spinner {
        width: 16px;
        height: 16px;
        border-width: 2px;
      }
    `];tt([f()],ge.prototype,"page",2);tt([f({type:Number})],ge.prototype,"width",2);tt([y()],ge.prototype,"refreshing",2);ge=tt([k("so-library-page")],ge);var co=Object.defineProperty,ho=Object.getOwnPropertyDescriptor,L=(t,e,s,i)=>{for(var r=i>1?void 0:i?ho(e,s):e,o=t.length-1,a;o>=0;o--)(a=t[o])&&(r=(i?a(e,s,r):a(r))||r);return i&&r&&co(e,s,r),r};const po={rooms:360,volumes:340,clock:340,queue:380,appearance:320,item:250,media:250,playlist:400,prompt:290,confirm:290,actions:250},uo=new Set(["item","media","prompt","confirm","actions"]),mo=700,ts=196,go=540;let A=class extends S{constructor(){super(),this.storageKey="sonora",this.keyboard=!1,this.width=1e3,this.height=700,this.pop=null,this.expanded=!1,this.query="",this.searchFocused=!1,this.recentIndex=-1,this.palette=Oe,this.prevPalette=null,this.look=qe,this.page="home",this.pageNonce=0,this.onAppearance=t=>{t.stopPropagation(),this.look=ct(t.detail),this.store?.save("appearance",JSON.stringify(this.look))},this.onPopover=t=>{t.stopPropagation(),this.pop=t.detail},this.onPopoverClose=()=>{this.pop=null},this.onToggleExpanded=()=>{this.expanded=!this.expanded,this.store?.save("expanded",this.expanded?"1":"0")},this.onHomeBackground=t=>{const e=this.renderRoot.querySelector("so-home");if(!e?.isEditing)return;t.composedPath().some(i=>i instanceof HTMLElement&&(i.matches('button, input, a, [role="button"], so-tile, [data-id]')||i.hasAttribute("data-nodrag")))||e.setEditing(!1)},this.onSearchInput=t=>{const e=t.target.value;this.query=e,this.recentIndex=-1,window.clearTimeout(this.recentTimer),e.trim()&&(this.recentTimer=window.setTimeout(()=>this.query===e&&this.store?.addRecentSearch(e),2e3))},this.onSearchKey=t=>{const e=this.showsRecents?this.store.recentSearches:[];if((t.key==="ArrowDown"||t.key==="ArrowUp")&&e.length){t.preventDefault();const s=this.recentIndex+(t.key==="ArrowDown"?1:-1);this.recentIndex=s<0?-1:Math.min(s,e.length-1)}else t.key==="Enter"?!this.query&&e[this.recentIndex]?this.pickRecent(e[this.recentIndex]):this.store?.addRecentSearch(this.query):t.key==="Escape"&&this.recentIndex>=0&&(this.recentIndex=-1,t.stopPropagation())},this.onFocusSearch=()=>{this.pop=null;const t=this.renderRoot.querySelector(".search input");t?.focus(),t?.select()},this.onKey=t=>{t.key==="Escape"&&(this.pop?(this.pop=null,t.preventDefault()):this.query&&(this.query="",t.preventDefault()))},this.onGlobalKey=t=>{const s=t.composedPath().some(i=>i instanceof HTMLElement&&(i.tagName==="INPUT"||i.tagName==="SELECT"||i.isContentEditable));t.key===" "&&!s&&!this.pop?(t.preventDefault(),this.store?.togglePlayPause()):(t.metaKey||t.ctrlKey)&&t.key.toLowerCase()==="f"&&this.source?.caps.search?(t.preventDefault(),this.renderRoot.querySelector(".search input")?.focus()):t.key==="Escape"&&this.onKey(t)},new hs(this,()=>this.store)}connectedCallback(){super.connectedCallback(),this.ro=new ResizeObserver(([t])=>{const{width:e,height:s}=t.contentRect;Math.abs(e-this.width)>.5&&(this.width=e),Math.abs(s-this.height)>.5&&(this.height=s)}),this.ro.observe(this),this.addEventListener("so-popover",this.onPopover),this.addEventListener("so-popover-close",this.onPopoverClose),this.addEventListener("toggle-expanded",this.onToggleExpanded),this.addEventListener("keydown",this.onKey),this.addEventListener("so-focus-search",this.onFocusSearch),this.keyboard&&window.addEventListener("keydown",this.onGlobalKey),this.store?.start()}disconnectedCallback(){super.disconnectedCallback(),this.ro?.disconnect(),this.removeEventListener("so-popover",this.onPopover),this.removeEventListener("so-popover-close",this.onPopoverClose),this.removeEventListener("toggle-expanded",this.onToggleExpanded),this.removeEventListener("keydown",this.onKey),this.removeEventListener("so-focus-search",this.onFocusSearch),window.removeEventListener("keydown",this.onGlobalKey),this.store?.stop()}willUpdate(t){if(t.has("source")&&this.source&&this.store?.source!==this.source){this.store?.stop(),this.store=new ci(this.source,{storageKey:this.storageKey,defaultPlayerId:this.defaultPlayer}),this.expanded=this.store.pref("expanded")==="1";const e=this.store.pref("page");this.page=ai(e)?e:"home",this.loadLook(),this.isConnected&&this.store.start()}else t.has("appearanceDefaults")&&this.loadLook();this.updatePalette()}updated(t){if(t.has("look"))for(const[e,s]of Object.entries(kr(this.look)))s?this.style.setProperty(e,s):this.style.removeProperty(e)}loadLook(){let t=null;try{t=JSON.parse(this.store?.pref("appearance")??"null")}catch{t=null}this.look=ct(t,ct(this.appearanceDefaults))}updatePalette(){const t=this.store?.selectedGroup,e=this.store?.source.artUrl(t?.track?.artUrl);if(this.artUrl=e,e!==this.paletteUrl){if(this.paletteUrl=e,!e){this.setPalette(Oe);return}gr(e).then(s=>{this.paletteUrl===e&&this.setPalette(s??Oe)})}}setPalette(t){t!==this.palette&&(this.prevPalette=this.palette,this.palette=t)}get hasLibrary(){return!!this.store?.source.caps.library}get currentPage(){return this.hasLibrary?this.page:"home"}get wide(){return this.hasLibrary&&!!this.store?.isConnected&&this.width>=mo}get contentWidth(){return this.wide?this.width-ts-10:this.width}selectPage(t){t===this.page&&!this.query.trim()&&!this.expanded&&this.pageNonce++,this.page=t,this.query="",this.expanded&&(this.expanded=!1,this.store?.save("expanded","0")),this.store?.save("page",t==="home"?null:t)}navButton(t){return n`<button class="nav" aria-current=${t===this.currentPage?"page":"false"} @click=${()=>this.selectPage(t)}>
      ${p(vt[t],18)}<span class="ellipsis">${D[t]}</span>
    </button>`}renderSidebar(){return n`<nav class="sidebar glass" style="width:${ts}px" aria-label="Library">
      ${this.navButton("home")}
      <div class="group" role="presentation">Library</div>
      ${ut.map(t=>this.navButton(t))}
    </nav>`}renderPageRow(){const t=this.width<go,e=this.currentPage;return n`<nav class="pages" aria-label="Library">
      ${["home",...ut].map(s=>{const i=t&&s!==e;return n`<button
          class="capsule ${i?"icon-only":""}"
          aria-current=${s===e?"page":"false"}
          title=${D[s]}
          aria-label=${D[s]}
          @click=${()=>this.selectPage(s)}
        >
          ${p(vt[s],16)}${i?d:n`<span>${D[s]}</span>`}
        </button>`})}
    </nav>`}get showsRecents(){return this.searchFocused&&!this.query&&!!this.store?.isConnected&&(this.store?.recentSearches.length??0)>0}pickRecent(t){this.query=t,this.recentIndex=-1,this.store?.addRecentSearch(t)}renderRecents(){if(!this.showsRecents)return d;const t=this.store;return n`<div class="recents glass" role="listbox" aria-label="Recent searches" @mousedown=${e=>e.preventDefault()}>
      <div class="recents-head">
        <span>Recent Searches</span>
        <button class="link" @click=${()=>t.clearRecentSearches()}>Clear</button>
      </div>
      ${t.recentSearches.map((e,s)=>n`<div
          class="recent ${s===this.recentIndex?"active":""}"
          role="option"
          aria-selected=${s===this.recentIndex}
          @click=${()=>this.pickRecent(e)}
        >
          ${p(h.history,16)}
          <span class="ellipsis">${e}</span>
          <button
            class="forget"
            title="Remove from recent searches"
            @click=${i=>{i.stopPropagation(),t.removeRecentSearch(e)}}
          >
            ${p(h.close,12)}
          </button>
        </div>`)}
    </div>`}popContent(t){const e=this.store;switch(t.kind){case"rooms":return n`<so-rooms .store=${e}></so-rooms>`;case"volumes":return n`<so-room-volumes .store=${e} ?showGroupVolume=${!!t.showGroupVolume}></so-room-volumes>`;case"clock":return n`<so-clock .store=${e}></so-clock>`;case"queue":return n`<so-queue .store=${e}></so-queue>`;case"appearance":return n`<so-appearance .value=${this.look} @appearance-change=${this.onAppearance}></so-appearance>`;case"item":return n`<so-item-menu .store=${e} .item=${t.item} .anchor=${this.pop?.anchor}></so-item-menu>`;case"media":return n`<so-media-menu .store=${e} .item=${t.item}></so-media-menu>`;case"playlist":return n`<so-playlist-detail .store=${e} .item=${t.item}></so-playlist-detail>`;case"prompt":return n`<so-prompt
          heading=${t.heading}
          placeholder=${t.placeholder??"Name"}
          .value=${t.value??""}
          confirmLabel=${t.confirmLabel}
          @submit=${s=>{this.pop=null,t.run(s.detail)}}
          @cancel=${()=>this.pop=null}
        ></so-prompt>`;case"actions":return n`<so-actions
          heading=${t.heading}
          .actions=${t.actions}
          @pick=${s=>{this.pop=null,t.actions[s.detail]?.run()}}
        ></so-actions>`;case"confirm":return n`<so-confirm
          heading=${t.heading}
          message=${t.message??""}
          confirmLabel=${t.confirmLabel}
          @confirm=${()=>{this.pop=null,t.run()}}
          @cancel=${()=>this.pop=null}
        ></so-confirm>`}}renderPopover(){const t=this.pop;if(!t||!this.store)return d;const e=this.width<560&&!uo.has(t.request.kind),s=this.getBoundingClientRect(),i=t.anchor.getBoundingClientRect(),r=Math.min(po[t.request.kind],this.width-20),o=i.left+i.width/2-s.left,a=Math.max(10,Math.min(o-r/2,this.width-r-10)),l=i.top+i.height/2-s.top<this.height/2;let c;if(t.request.kind==="playlist")c=`left:${a}px;top:54px;width:${r}px;max-height:${this.height-64}px;--origin:top center`;else if(l){const m=i.bottom-s.top+8;c=`left:${a}px;top:${m}px;width:${r}px;max-height:${this.height-m-10}px;--origin:top center`}else{const m=s.bottom-i.top+8;c=`left:${a}px;bottom:${m}px;width:${r}px;max-height:${this.height-m-10}px;--origin:bottom center`}const u=t.request.kind==="queue";return u&&!e&&(c=c.replace(/max-height:([\d.]+)px/,(m,g)=>`max-height:${Math.min(540,Number(g))}px`)),n`<div class="scrim ${e?"sheet":""}" @click=${()=>this.pop=null}></div>
      <div class="pop ${e?"sheet":""}" style=${c} role="dialog">
        ${e?n`<div class="grabber"></div>`:d}
        ${u?n`<div style="display:flex;flex-direction:column;min-height:0;height:auto;max-height:inherit">
              ${this.popContent(t.request)}
            </div>`:n`<div class="scroll">${this.popContent(t.request)}</div>`}
      </div>`}renderMain(){const t=this.store;if(this.query.trim().length>0&&t.isConnected)return n`<div class="scroller scroll"><so-search class="fade" .store=${t} .query=${this.query}></so-search></div>`;switch(t.household.status){case"connected":if(t.selectedGroup){const s=this.contentWidth;if(this.expanded)return n`<so-now-playing class="fade" .store=${t} .width=${s} .height=${this.height-170}></so-now-playing>`;const i=this.currentPage;return mi(`${i}:${this.pageNonce}`,i==="home"?n`<div class="scroller scroll" @click=${this.onHomeBackground}><so-home class="fade" .store=${t} .width=${s-48}></so-home></div>`:n`<div class="scroller scroll"><so-library-page class="fade" .store=${t} .page=${i} .width=${s-48}></so-library-page></div>`)}return n`<div class="state"><div class="big">No Rooms</div><div class="secondary">No Sonos rooms were found.</div></div>`;case"unreachable":return n`<div class="state">
          ${p(h.offline,40)}
          <div class="big">Can't Find Your Speakers</div>
          <div class="secondary">Make sure Sonora is on the same network as your Sonos system.</div>
          ${this.source?.reconnect?n`<button class="capsule prominent" @click=${()=>this.source?.reconnect?.()}>Try Again</button>`:d}
        </div>`;default:return n`<div class="state"><div class="spinner"></div><div class="secondary" style="font-size:17px">Looking for speakers…</div></div>`}}render(){const t=this.store;if(!t)return n`<div class="state"><div class="spinner"></div></div>`;const e=this.query.trim().length>0,s=t.source.caps,i=this.look,r=wr(i.background),o=r||i.background==="black"?null:this.prevPalette,a=i.background==="black"?"#000":gt(r??this.palette),l=i.background==="blurred"&&this.artUrl,c=this.expanded&&!e?i.dim*.3:i.dim;return n`
      ${o?n`<div class="backdrop-prev" style="background:${gt(o)}"></div>`:d}
      <div class="backdrop" style="background:${a}"></div>
      ${l?n`<img
            class="backdrop-art"
            src=${this.artUrl}
            alt=""
            referrerpolicy="no-referrer"
            @load=${u=>u.target.classList.add("on")}
          />`:d}
      <div class="shade" style="background-color:rgba(0,0,0,${c.toFixed(3)})"></div>
      <div class="shell">
        ${this.wide?this.renderSidebar():d}
        <div class="column">
          <div class="top" style=${t.isConnected?"":"visibility:hidden"}>
            ${s.search?n`<div class="search-wrap">
                  <label class="search glass">
                    ${p(h.search,18)}
                    <input
                      type="search"
                      placeholder="Search music"
                      aria-label="Search"
                      aria-autocomplete="list"
                      .value=${this.query}
                      @input=${this.onSearchInput}
                      @focus=${()=>this.searchFocused=!0}
                      @blur=${()=>{this.searchFocused=!1,this.recentIndex=-1}}
                      @keydown=${this.onSearchKey}
                    />
                    ${this.query?n`<button class="clear" title="Clear" @click=${()=>this.query=""}>${p(h.close,14)}</button>`:d}
                  </label>
                  ${this.renderRecents()}
                </div>`:n`<span class="heading">${this.expanded?"Now Playing":D[this.currentPage]}</span>`}
            ${s.search?d:n`<span class="spacer"></span>`}
            ${t.online?d:n`<span class="offline-banner">${p(h.offline,14)} Reconnecting…</span>`}
            <button
              class="round glass qbtn ${this.pop?.request.kind==="appearance"?"active":""}"
              title="Appearance"
              @click=${u=>this.pop=this.pop?.request.kind==="appearance"?null:{request:{kind:"appearance"},anchor:u.currentTarget}}
            >
              ${p(h.palette,18)}
            </button>
            <button
              class="round glass ${this.pop?.request.kind==="queue"?"active":""}"
              title="Up Next"
              @click=${u=>this.pop=this.pop?.request.kind==="queue"?null:{request:{kind:"queue"},anchor:u.currentTarget}}
            >
              ${p(h.list,18)}
            </button>
          </div>
          ${this.hasLibrary&&t.isConnected&&!this.wide&&!(this.expanded&&!e)?this.renderPageRow():d}
          <div class="main">${this.renderMain()}</div>
          ${t.isConnected?n`<so-player-bar .store=${t} .width=${this.contentWidth-20} .expanded=${this.expanded} .open=${this.pop?.request.kind??null}></so-player-bar>`:d}
        </div>
      </div>
      ${this.renderPopover()}
      ${t.errorMessage?n`<div class="toast" role="alert" @click=${()=>t.dismissError()}>${p(h.alert,18)}<span class="ellipsis">${t.errorMessage}</span></div>`:t.notice?n`<div class="toast notice" role="status" @click=${()=>t.dismissNotice()}>${p(h.check,18)}<span class="ellipsis">${t.notice}</span></div>`:d}
    `}};A.styles=[C,w`
      :host {
        display: block;
        position: relative;
        height: 100%;
        min-height: 440px;
        overflow: hidden;
        background: #121218;
        isolation: isolate;
        container-type: inline-size;
      }
      .backdrop,
      .backdrop-prev {
        position: absolute;
        inset: -10%;
        z-index: -2;
        filter: blur(30px) saturate(1.1);
        transition: opacity 1.2s ease;
      }
      .backdrop-prev {
        z-index: -3;
      }
      .backdrop-art {
        position: absolute;
        inset: -12%;
        width: 124%;
        height: 124%;
        z-index: -2;
        object-fit: cover;
        filter: blur(70px) saturate(1.35) brightness(0.8);
        opacity: 0;
        transition: opacity 1s ease;
      }
      .backdrop-art.on {
        opacity: 0.8;
      }
      .shade {
        position: absolute;
        inset: 0;
        z-index: -1;
        background: linear-gradient(rgba(0, 0, 0, 0.05), rgba(0, 0, 0, 0.45));
        transition: background-color 0.4s;
      }
      .shell {
        position: absolute;
        inset: 0;
        display: flex;
        gap: 10px;
        padding: 10px;
      }
      .column {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;
        gap: 10px;
      }
      /* Library sidebar (wide layouts). */
      .sidebar {
        flex: none;
        display: flex;
        flex-direction: column;
        gap: 2px;
        padding: 10px 8px;
        border-radius: var(--so-radius);
        overflow-y: auto;
        scrollbar-width: none;
      }
      .sidebar .group {
        padding: 16px 10px 6px;
        font-size: 11px;
        font-weight: 600;
        letter-spacing: 0.04em;
        text-transform: uppercase;
        color: var(--so-tertiary);
      }
      .nav {
        display: flex;
        align-items: center;
        gap: 10px;
        width: 100%;
        min-height: 34px;
        padding: 0 10px;
        border-radius: 10px;
        font-size: 14px;
        font-weight: 500;
        text-align: left;
        color: var(--so-text);
        transition: background 0.15s;
      }
      .nav .icon {
        color: var(--so-accent);
      }
      .nav:hover {
        background: var(--so-fill);
      }
      .nav[aria-current='page'] {
        background: color-mix(in srgb, var(--so-accent) 28%, transparent);
      }
      .nav[aria-current='page'] .icon {
        color: var(--so-text);
      }
      /* Library pages (narrow layouts): a row of buttons under the search field. */
      .pages {
        display: flex;
        gap: 6px;
        padding: 0 14px;
        overflow-x: auto;
        scrollbar-width: none;
        flex: none;
      }
      .pages::-webkit-scrollbar {
        display: none;
      }
      .pages .capsule {
        flex: none;
        height: 30px;
        color: var(--so-secondary);
      }
      .pages .capsule.icon-only {
        width: 38px;
        padding: 0;
        justify-content: center;
      }
      .pages .capsule[aria-current='page'] {
        background: color-mix(in srgb, var(--so-accent) 30%, transparent);
        color: var(--so-text);
      }
      .top {
        display: flex;
        align-items: center;
        gap: 10px;
        min-height: 36px;
        padding: 0 14px;
      }
      .search-wrap {
        flex: 1;
        max-width: 640px;
        min-width: 0;
        position: relative;
      }
      .recents {
        position: absolute;
        top: calc(100% + 6px);
        left: 0;
        right: 0;
        z-index: 30;
        padding: 4px 6px 6px;
        border-radius: 16px;
        background: rgba(30, 30, 34, 0.97);
        box-shadow: 0 12px 32px rgba(0, 0, 0, 0.4);
        border: 1px solid rgba(255, 255, 255, 0.08);
      }
      .recents-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 8px 8px 4px;
        font-size: 12px;
        font-weight: 600;
        color: var(--so-secondary);
      }
      .recents .link {
        background: none;
        border: none;
        color: var(--so-secondary);
        font: inherit;
        font-weight: 400;
        cursor: pointer;
        padding: 0;
      }
      .recents .link:hover {
        color: var(--so-text);
      }
      .recent {
        display: flex;
        align-items: center;
        gap: 10px;
        height: 34px;
        padding: 0 8px;
        border-radius: 8px;
        cursor: pointer;
        color: var(--so-text);
        font-size: 14px;
      }
      .recent > svg {
        color: var(--so-secondary);
        flex: none;
      }
      .recent span {
        flex: 1;
        min-width: 0;
      }
      .recent:hover,
      .recent.active {
        background: color-mix(in srgb, var(--so-accent) 30%, transparent);
      }
      .recent .forget {
        display: none;
        background: none;
        border: none;
        color: var(--so-secondary);
        cursor: pointer;
        padding: 4px;
      }
      .recent:hover .forget {
        display: inline-flex;
      }
      @media (hover: none) {
        .recent .forget {
          display: inline-flex;
        }
      }
      .search {
        width: 100%;
        box-sizing: border-box;
        display: flex;
        align-items: center;
        gap: 8px;
        height: 36px;
        padding: 0 12px;
        border-radius: 999px;
        color: var(--so-secondary);
      }
      .search input {
        flex: 1;
        min-width: 0;
        background: none;
        border: none;
        outline: none;
        color: var(--so-text);
        font: inherit;
        font-size: 14px;
      }
      /* Our own clear button replaces the browser's built-in one. */
      .search input::-webkit-search-cancel-button,
      .search input::-webkit-search-decoration {
        -webkit-appearance: none;
        appearance: none;
        display: none;
      }
      .search input::placeholder {
        color: var(--so-tertiary);
      }
      .search .clear {
        display: grid;
        place-items: center;
        width: 20px;
        height: 20px;
        border-radius: 50%;
        background: rgba(255, 255, 255, 0.2);
        color: #111;
      }
      .top .spacer {
        flex: 1;
      }
      .qbtn {
        margin-left: auto;
      }
      .top .round {
        width: 36px;
        height: 36px;
      }
      .heading {
        font-size: 13px;
        font-weight: 600;
        color: var(--so-secondary);
        letter-spacing: 0.02em;
      }
      .main {
        flex: 1;
        min-height: 0;
        position: relative;
      }
      .scroller {
        position: absolute;
        inset: 0;
        padding: 6px 14px 24px;
        -webkit-mask-image: linear-gradient(transparent 0, black 14px, black calc(100% - 14px), transparent 100%);
        mask-image: linear-gradient(transparent 0, black 14px, black calc(100% - 14px), transparent 100%);
      }
      .fade {
        animation: fade 0.3s ease;
      }
      @keyframes fade {
        from {
          opacity: 0;
          transform: scale(0.985);
        }
      }
      .state {
        position: absolute;
        inset: 0;
        display: grid;
        place-content: center;
        justify-items: center;
        gap: 14px;
        text-align: center;
        padding: 30px;
      }
      .state .big {
        font-size: 20px;
        font-weight: 600;
      }
      .spinner {
        width: 30px;
        height: 30px;
        border-radius: 50%;
        border: 3px solid rgba(255, 255, 255, 0.18);
        border-top-color: white;
        animation: spin 0.9s linear infinite;
      }
      @keyframes spin {
        to {
          transform: rotate(1turn);
        }
      }
      /* popovers */
      .scrim {
        position: absolute;
        inset: 0;
        z-index: 10;
      }
      .scrim.sheet {
        background: rgba(0, 0, 0, 0.35);
        animation: fadein 0.2s ease;
      }
      @keyframes fadein {
        from {
          opacity: 0;
        }
      }
      .pop {
        position: absolute;
        z-index: 11;
        border-radius: 18px;
        background: var(--sonora-pop, rgba(36, 36, 44, 0.82));
        -webkit-backdrop-filter: blur(40px) saturate(180%);
        backdrop-filter: blur(40px) saturate(180%);
        border: 0.5px solid rgba(255, 255, 255, 0.14);
        box-shadow:
          0 20px 60px rgba(0, 0, 0, 0.45),
          inset 0 1px 0 rgba(255, 255, 255, 0.08);
        display: flex;
        flex-direction: column;
        overflow: hidden;
        animation: pop 0.22s cubic-bezier(0.3, 1.3, 0.6, 1);
        transform-origin: var(--origin, bottom center);
      }
      .pop > .scroll {
        min-height: 0;
        flex: 1;
      }
      .pop.sheet {
        left: 6px !important;
        right: 6px;
        bottom: 6px !important;
        top: auto !important;
        width: auto !important;
        max-height: 82% !important;
        border-radius: 22px;
        animation: sheet 0.28s cubic-bezier(0.2, 1, 0.4, 1);
      }
      .grabber {
        width: 36px;
        height: 5px;
        border-radius: 3px;
        background: rgba(255, 255, 255, 0.3);
        margin: 7px auto 0;
        flex: none;
      }
      @keyframes pop {
        from {
          opacity: 0;
          transform: scale(0.94);
        }
      }
      @keyframes sheet {
        from {
          transform: translateY(40%);
          opacity: 0;
        }
      }
      .toast {
        position: absolute;
        left: 50%;
        bottom: 128px;
        transform: translateX(-50%);
        z-index: 20;
        display: flex;
        align-items: center;
        gap: 8px;
        max-width: calc(100% - 40px);
        padding: 10px 16px;
        border-radius: 999px;
        background: rgba(120, 30, 30, 0.6);
        -webkit-backdrop-filter: blur(20px);
        backdrop-filter: blur(20px);
        border: 0.5px solid rgba(255, 120, 110, 0.3);
        font-size: 14px;
        animation: fadein 0.2s;
        cursor: pointer;
      }
      .toast.notice {
        background: var(--so-glass-strong);
        border-color: var(--so-hairline);
      }
      .toast.notice .icon {
        color: #30d158;
      }
      .offline-banner {
        font-size: 12px;
        color: var(--so-secondary);
        display: flex;
        align-items: center;
        gap: 6px;
      }
    `];L([f({attribute:!1})],A.prototype,"source",2);L([f({attribute:"storage-key"})],A.prototype,"storageKey",2);L([f({attribute:"default-player"})],A.prototype,"defaultPlayer",2);L([f({type:Boolean})],A.prototype,"keyboard",2);L([f({attribute:!1})],A.prototype,"appearanceDefaults",2);L([y()],A.prototype,"store",2);L([y()],A.prototype,"width",2);L([y()],A.prototype,"height",2);L([y()],A.prototype,"pop",2);L([y()],A.prototype,"expanded",2);L([y()],A.prototype,"query",2);L([y()],A.prototype,"searchFocused",2);L([y()],A.prototype,"recentIndex",2);L([y()],A.prototype,"palette",2);L([y()],A.prototype,"prevPalette",2);L([y()],A.prototype,"look",2);L([y()],A.prototype,"artUrl",2);L([y()],A.prototype,"page",2);L([y()],A.prototype,"pageNonce",2);A=L([k("sonora-app")],A);const fo=2,vo=16,yo=32,bo=["x-sonosapi-stream:","x-sonosapi-radio:","x-rincon-mp3radio:","x-sonosapi-hls:","x-sonosapi-hls-static:","hls-radio:","aac:"],$o="object.item.audioItem.audioBroadcast",dt="sonora-line-in:",xo=[["bass","number",["bass"],["_bass"]],["treble","number",["treble"],["_treble"]],["loudness","switch",["loudness"],["_loudness"]],["nightMode","switch",["night_mode","night_sound"],["_night_sound","_night_mode"]],["speech","switch",["dialog_level","speech_enhancement"],["_speech_enhancement","_dialog_level"]],["crossfade","switch",["cross_fade","crossfade"],["_crossfade","_cross_fade"]]];class wo extends ri{constructor(e){super(),this.entityFilter=e,this.caps={search:!1,crossfade:!0,queueDetails:!1,queueActions:!1,sleepTimerRemaining:!1,alarms:!0,alarmCreate:!1,alarmDelete:!1,alarmFields:{days:!1,room:!1,sound:!1,duration:!1,shuffle:!1,volume:!0,includeGroupedRooms:!0},tv:!0,lineIn:!0,playlists:!1,editFavorites:!1,editPlaylists:!1,servicePlaylists:!1,library:!1},this.household=ds(),this.players=[],this.extras=new Map,this.alarmEntities=[],this.lastStates=new Map,this.throttles=new Map,this.lastAlarmStates=new Map}update(e){const s=!this.hass,i=this.hass?.entities!==e.entities||this.hass?.devices!==e.devices;this.hass=e,(s||i)&&this.index();let r=s||i;const o=[...this.players,...this.alarmEntities,...[...this.extras.values()].flatMap(l=>Object.values(l))];for(const l of o){const c=e.states[l];this.lastStates.get(l)!==c&&(r=!0,this.lastStates.set(l,c))}if(!r)return;const a=this.alarmEntities.some(l=>this.lastAlarmStates.get(l)!==e.states[l]);if(a)for(const l of this.alarmEntities)this.lastAlarmStates.set(l,e.states[l]);this.household=this.build(),this.emit({type:"household",household:this.household}),a&&!s&&this.emit({type:"alarms"})}index(){const e=this.hass,s=e.entities,i=a=>s?s[a]?.platform==="sonos":!0;let r=Object.keys(e.states).filter(a=>a.startsWith("media_player.")&&i(a));s||(r=r.filter(a=>"group_members"in(e.states[a]?.attributes??{}))),this.entityFilter?.length&&(r=r.filter(a=>this.entityFilter.includes(a))),r.sort((a,l)=>this.playerName(a).localeCompare(this.playerName(l))),this.players=r,this.extras.clear();const o=Object.keys(e.states);for(const a of r){const l=s?.[a]?.device_id,c=a.slice(13),u={};for(const[m,g,v,b]of xo){let $;s&&l&&($=o.find(x=>x.startsWith(g+".")&&s[x]?.device_id===l&&s[x]?.platform==="sonos"&&v.includes(s[x]?.translation_key??""))),$??=b.map(x=>`${g}.${c}${x}`).find(x=>x in e.states),$&&(u[m]=$)}this.extras.set(a,u)}this.alarmEntities=o.filter(a=>a.startsWith("switch.")&&i(a)&&e.states[a]?.attributes?.alarm_id!=null)}playerName(e){const s=this.hass,i=s.entities?.[e]?.device_id,r=i?s.devices?.[i]:void 0;return r?.name_by_user||r?.name||s.states[e]?.attributes?.friendly_name||e}playerForDevice(e){if(e)return this.players.find(s=>this.hass.entities?.[s]?.device_id===e)}num(e){const s=e?parseFloat(this.hass.states[e]?.state??""):NaN;return Number.isFinite(s)?s:void 0}on(e){if(!e)return null;const s=this.hass.states[e]?.state;return s==="on"?!0:s==="off"?!1:null}build(){const e=this.hass,s=[],i=[];for(const l of this.players){const c=e.states[l],u=e.entities?.[l]?.device_id,m=u&&e.devices?.[u]?.model||"";if(!c||c.state==="unavailable"||c.state==="unknown"){s.push({id:l,name:this.playerName(l),model:m});continue}const g=c.attributes,v=this.extras.get(l)??{},b=g.source_list??[];i.push({id:l,name:this.playerName(l),ip:"",model:m,icon:"",groupId:"",isCoordinator:!1,hasTvInput:b.includes("TV"),hasLineIn:b.includes("Line-in"),volume:Math.round((g.volume_level??0)*100),muted:!!g.is_volume_muted,bass:Math.round(this.num(v.bass)??0),treble:Math.round(this.num(v.treble)??0),loudness:this.on(v.loudness)??!1,nightMode:this.on(v.nightMode),speechEnhancement:this.on(v.speech),hasBass:!!v.bass,hasTreble:!!v.treble,hasLoudness:!!v.loudness})}const r=new Set(i.map(l=>l.id)),o=[],a=new Set;for(const l of i){const c=e.states[l.id].attributes.group_members??[l.id];if(c.length&&c[0]!==l.id)continue;const u=[l.id,...c.filter(m=>m!==l.id&&r.has(m)&&!a.has(m))];u.forEach(m=>a.add(m)),o.push(this.group(l,u,i))}for(const l of i)a.has(l.id)||o.push(this.group(l,[l.id],i));for(const l of o)for(const c of l.memberIds){const u=i.find(m=>m.id===c);u.groupId=l.id,u.isCoordinator=c===l.coordinatorId}return{status:i.length?"connected":this.players.length?"unreachable":"searching",offline:s,liveEvents:!0,groups:o,players:i}}group(e,s,i){const r=this.hass.states[e.id],o=r.attributes,a=s.map(_=>i.find(O=>O.id===_)).filter(Boolean),l=o.media_content_id??"",c=o.source==="TV"?"tv":o.source==="Line-in"?"lineIn":o.media_channel||bo.some(_=>l.startsWith(_))?"radio":o.queue_position!=null||o.queue_size?"queue":o.media_title?"stream":"nothing",u=o.media_title??o.media_channel??(c==="tv"?"TV":c==="lineIn"?"Line-In":void 0),m=u?{title:u,artist:o.media_artist??null,album:o.media_album_name??null,artUrl:o.entity_picture??null,durationSecs:Math.round(o.media_duration??0),uri:l||c,station:o.media_channel??null}:null,g=o.supported_features??0,v=r.state==="playing"?"playing":r.state==="paused"?"paused":r.state==="buffering"?"transitioning":"stopped",b=this.extras.get(e.id)??{},$=o.media_position_updated_at?Date.parse(o.media_position_updated_at):Date.now(),x=a.length>1?`${e.name} + ${a.length-1}`:e.name;return{id:e.id,coordinatorId:e.id,name:x,memberIds:s,playback:v,track:m,nextTrack:null,positionSecs:o.media_position??0,positionTimestampMs:Number.isFinite($)?$:Date.now(),queuePosition:c==="queue"?o.queue_position??0:0,queueLength:o.queue_size??0,source:c,shuffle:!!o.shuffle,repeat:o.repeat==="all"||o.repeat==="one"?o.repeat:"off",crossfade:this.on(b.crossfade)??!1,volume:Math.round(a.reduce((_,O)=>_+O.volume,0)/Math.max(1,a.length)),muted:a.length>0&&a.every(_=>_.muted),canSeek:!!(g&fo)&&(m?.durationSecs??0)>0&&c==="queue",canSkip:!!(g&(yo|vo))&&c==="queue",sleepTimerRemainingSecs:null}}artUrl(e){if(e){if(e.startsWith("/"))return this.hass?.hassUrl?this.hass.hassUrl(e):e;if(!(e.startsWith("http://")&&location.protocol==="https:"))return e}}call(e,s,i={},r){return this.hass.callService(e,s,i,r?{entity_id:r}:void 0).then(()=>{})}mp(e,s,i={}){return this.call("media_player",e,i,s)}throttle(e,s){let i=this.throttles.get(e);i||(i={last:0},this.throttles.set(e,i));const r=i,o=Date.now();return o-r.last>=250&&!r.timer?(r.last=o,s().then(()=>{})):(r.pending=s,r.timer||(r.timer=window.setTimeout(()=>{r.timer=void 0,r.last=Date.now();const a=r.pending;r.pending=void 0,a?.()},Math.max(0,250-(o-r.last)))),Promise.resolve())}groupOf(e){return this.household.groups.find(s=>s.id===e||s.coordinatorId===e)}play(e){return this.mp("media_play",e)}pause(e){return this.mp("media_pause",e)}togglePlayPause(e){return this.mp("media_play_pause",e)}next(e){return this.mp("media_next_track",e)}previous(e){return this.mp("media_previous_track",e)}seek(e,s){return this.mp("media_seek",e,{seek_position:Math.max(0,Math.round(s))})}async setPlayMode(e,s,i){const r=this.groupOf(e);(!r||r.shuffle!==s)&&await this.mp("shuffle_set",e,{shuffle:s}),(!r||r.repeat!==i)&&await this.mp("repeat_set",e,{repeat:i})}setCrossfade(e,s){const i=this.extras.get(e)?.crossfade;return i?this.call("switch",s?"turn_on":"turn_off",{},i):Promise.reject(new Error("Crossfade switch not found for this room"))}setGroupVolume(e,s){const i=this.groupOf(e);if(!i)return Promise.resolve();const r=this.household.players.filter(a=>i.memberIds.includes(a.id));if(r.length<=1)return this.setPlayerVolume(e,s);const o=r.reduce((a,l)=>a+l.volume,0)/r.length;return this.throttle(`group:${e}`,()=>Promise.all(r.map(a=>{const l=o>0?a.volume*s/o:s;return this.mp("volume_set",a.id,{volume_level:Math.max(0,Math.min(100,Math.round(l)))/100})})))}setGroupMute(e,s){const i=this.groupOf(e);return Promise.all((i?.memberIds??[e]).map(r=>this.mp("volume_mute",r,{is_volume_muted:s}))).then(()=>{})}setPlayerVolume(e,s){return this.throttle(`player:${e}`,()=>this.mp("volume_set",e,{volume_level:Math.max(0,Math.min(100,Math.round(s)))/100}))}setPlayerMute(e,s){return this.mp("volume_mute",e,{is_volume_muted:s})}setEq(e,s){const i=this.extras.get(e)??{},r=(o,a)=>o?this.call("switch",a?"turn_on":"turn_off",{},o):Promise.reject(new Error("Setting not available for this speaker"));return"bass"in s?i.bass?this.call("number","set_value",{value:s.bass},i.bass):Promise.reject(new Error("Bass not available")):"treble"in s?i.treble?this.call("number","set_value",{value:s.treble},i.treble):Promise.reject(new Error("Treble not available")):"loudness"in s?r(i.loudness,s.loudness):"nightMode"in s?r(i.nightMode,s.nightMode):r(i.speech,s.speechEnhancement)}join(e,s){return this.mp("join",s,{group_members:[e]})}leave(e){return this.mp("unjoin",e)}async setGroupMembers(e,s){const r=this.groupOf(e)?.memberIds??[e],o=s.filter(l=>!r.includes(l)&&l!==e),a=r.filter(l=>!s.includes(l)&&l!==e);o.length&&await this.mp("join",e,{group_members:o}),a.length&&await this.mp("unjoin",a)}browseTarget(){return this.household.groups[0]?.coordinatorId??this.players[0]}browseHa(e,s,i){return this.hass.callWS({type:"media_player/browse_media",entity_id:e,media_content_type:s,media_content_id:i})}async favorites(){const e=this.browseTarget();if(!e)return[];const s=[];try{const r=((await this.browseHa(e,"favorites","")).children??[]).filter(a=>a.media_content_type==="favorites_folder"),o=await Promise.all(r.map(a=>this.browseHa(e,"favorites_folder",a.media_content_id).catch(()=>null)));r.forEach((a,l)=>{const c=a.media_content_id===$o,u=ko(a.title);for(const m of o[l]?.children??[])m.media_content_type==="favorite_item_id"&&s.push({id:m.media_content_id,kind:"favorite",title:m.title,subtitle:u,artUrl:m.thumbnail??null,isStream:c,section:c?"radio":"music"})})}catch{}s.sort((i,r)=>i.title.localeCompare(r.title));for(const i of this.household.players)i.hasLineIn&&s.push({id:dt+i.id,kind:"favorite",title:`${i.name} Line-In`,subtitle:"Line-In",isStream:!0,section:"input"});return s}async playlists(){return[]}playItem(e,s,i){if(s.id.startsWith(dt)){const r=s.id.slice(dt.length);return r===e?this.mp("select_source",e,{source:"Line-in"}):this.mp("select_source",r,{source:"Line-in"})}return this.mp("play_media",e,{media_content_type:"favorite_item_id",media_content_id:s.id})}async queue(e){if(!this.hass)return[];const s=await this.hass.callWS({type:"call_service",domain:"sonos",service:"get_queue",target:{entity_id:e},return_response:!0});return(s?.response?.[e]??Object.values(s?.response??{})[0]??[]).map((r,o)=>({position:o+1,title:r.media_title??"Unknown",artist:r.media_artist??null,album:r.media_album_name??null,artUrl:r.media_image_url??null,durationSecs:r.media_duration??0}))}playQueuePosition(e,s){return this.call("sonos","play_queue",{queue_position:s-1},e)}async removeQueuePosition(e,s){await this.call("sonos","remove_from_queue",{queue_position:s-1},e),this.emit({type:"queue",groupId:e})}clearQueue(e){return this.mp("clear_playlist",e)}setSleepTimer(e,s){return s>0?this.call("sonos","set_sleep_timer",{sleep_time:s*60},e):this.call("sonos","clear_sleep_timer",{},e)}async alarms(){const e=this.hass;return e?this.alarmEntities.map(s=>{const i=e.states[s];if(!i)return null;const r=i.attributes,[o,a]=String(r.time??"00:00").split(":").map(Number),[l,c]=String(r.duration??"01:00").split(":").map(Number),{days:u,once:m}=Co(String(r.recurrence??"DAILY")),g=this.playerForDevice(e.entities?.[s]?.device_id)??"";return{id:String(r.alarm_id),hour:o||0,minute:a||0,days:u,once:m,enabled:i.state==="on",roomId:g,volume:Math.round((r.volume??0)*100),includeGroupedRooms:!!r.include_linked_zones,shuffle:String(r.play_mode??"").startsWith("SHUFFLE"),durationMins:(l||0)*60+(c||0),sourceTitle:"",programUri:"",programMetadata:"",entityId:s}}).filter(s=>!!s).sort((s,i)=>s.hour*60+s.minute-(i.hour*60+i.minute)):[]}async saveAlarm(e,s){const i=(await this.alarms()).find(a=>a.id===e.id);if(!i)throw new Error("This alarm no longer exists");if(i.hour===e.hour&&i.minute===e.minute&&i.volume===e.volume&&i.includeGroupedRooms===e.includeGroupedRooms)await this.call("switch",e.enabled?"turn_on":"turn_off",{},i.entityId);else{const a=parseInt(e.id.split(":").pop()??"",10);if(!Number.isFinite(a))throw new Error("This alarm can only be switched on or off here");const l=i.roomId||this.players[0];await this.call("sonos","update_alarm",{alarm_id:a,time:`${ss(e.hour)}:${ss(e.minute)}:00`,volume:Math.max(0,Math.min(1,e.volume/100)),enabled:e.enabled,include_linked_zones:e.includeGroupedRooms},l)}return(await this.alarms()).map(a=>a.id===e.id?{...a,...e}:a)}playTv(e){return this.mp("select_source",e,{source:"TV"})}playLineIn(e,s){return this.mp("select_source",s===e?e:s,{source:"Line-in"})}}const ss=t=>String(t).padStart(2,"0");function ko(t){return{Playlists:"Playlist",Albums:"Album",Tracks:"Track",Artists:"Artist",Radio:"Radio",Podcasts:"Podcast",Genres:"Genre",Composers:"Composer"}[t]??t}function Co(t){switch(t){case"DAILY":return{days:[0,1,2,3,4,5,6],once:!1};case"WEEKDAYS":return{days:[1,2,3,4,5],once:!1};case"WEEKENDS":return{days:[0,6],once:!1};case"ONCE":return{days:[],once:!0}}if(t.startsWith("ON_")){const e=[...new Set([...t.slice(3)].map(Number).filter(s=>s>=0&&s<=6))];return{days:e,once:e.length===0}}return{days:[],once:!1}}var Po=Object.defineProperty,Ao=Object.getOwnPropertyDescriptor,St=(t,e,s,i)=>{for(var r=i>1?void 0:i?Ao(e,s):e,o=t.length-1,a;o>=0;o--)(a=t[o])&&(r=(i?a(e,s,r):a(r))||r);return i&&r&&Po(e,s,r),r};const Lo=[{name:"entities",selector:{entity:{multiple:!0,filter:{integration:"sonos",domain:"media_player"}}}},{name:"default_entity",selector:{entity:{filter:{integration:"sonos",domain:"media_player"}}}},{name:"height",selector:{number:{min:420,max:1600,step:10,unit_of_measurement:"px",mode:"box"}}},{name:"background",selector:{select:{mode:"dropdown",options:[{value:"artwork",label:"Artwork"},{value:"blurred",label:"Blurred Artwork"},{value:"midnight",label:"Midnight"},{value:"aurora",label:"Aurora"},{value:"ocean",label:"Ocean"},{value:"sunset",label:"Sunset"},{value:"forest",label:"Forest"},{value:"graphite",label:"Graphite"},{value:"black",label:"Pure Black"}]}}},{name:"dim",selector:{number:{min:0,max:70,step:5,unit_of_measurement:"%",mode:"slider"}}},{name:"glass",selector:{select:{mode:"list",options:[{value:"frosted",label:"Frosted"},{value:"clear",label:"Clear"}]}}},{name:"accent",selector:{text:{}}}],ht={entities:"Rooms (leave empty for every Sonos speaker)",default_entity:"Room selected first",height:"Card height",accent:"Accent color (CSS, e.g. #0a84ff)",background:"Background",dim:"Dim background",glass:"Glass"};let Ee=class extends S{constructor(){super(...arguments),this.config={type:"custom:sonora-card"}}setConfig(t){this.config=t}changed(t){const e={...t};for(const s of Object.keys(e)){const i=e[s];(i===""||i==null||Array.isArray(i)&&i.length===0)&&delete e[s]}e.type=this.config.type??"custom:sonora-card",this.config=e,this.dispatchEvent(new CustomEvent("config-changed",{detail:{config:this.config},bubbles:!0,composed:!0}))}render(){return this.hass?customElements.get("ha-form")?n`<ha-form
        .hass=${this.hass}
        .data=${this.config}
        .schema=${Lo}
        .computeLabel=${t=>ht[t.name]??t.name}
        @value-changed=${t=>this.changed(t.detail.value)}
      ></ha-form>`:n`<div class="fallback">
      <label
        >${ht.entities}
        <input
          .value=${(this.config.entities??[]).join(", ")}
          @change=${t=>this.changed({...this.config,entities:t.target.value.split(",").map(e=>e.trim()).filter(Boolean)})}
      /></label>
      <label
        >${ht.height}
        <input type="number" .value=${String(this.config.height??"")} @change=${t=>this.changed({...this.config,height:Number(t.target.value)||void 0})}
      /></label>
    </div>`:d}};Ee.styles=w`
    .fallback {
      display: grid;
      gap: 12px;
    }
    label {
      display: grid;
      gap: 4px;
      font-size: 14px;
    }
    input {
      font: inherit;
      padding: 6px 8px;
    }
  `;St([f({attribute:!1})],Ee.prototype,"hass",2);St([y()],Ee.prototype,"config",2);Ee=St([k("sonora-card-editor")],Ee);var _o=Object.defineProperty,Mo=Object.getOwnPropertyDescriptor,ye=(t,e,s,i)=>{for(var r=i>1?void 0:i?Mo(e,s):e,o=t.length-1,a;o>=0;o--)(a=t[o])&&(r=(i?a(e,s,r):a(r))||r);return i&&r&&_o(e,s,r),r};const So="0.1.0";let B=class extends S{constructor(){super(...arguments),this.isPanel=!1,this.preview=!1}static getConfigElement(){return document.createElement("sonora-card-editor")}static getStubConfig(){return{}}setConfig(t){if(!t||typeof t!="object")throw new Error("Invalid configuration");if(t.entities&&!Array.isArray(t.entities))throw new Error("`entities` must be a list of media_player entity ids");const e=this.config;this.config=t,e&&JSON.stringify(e.entities??[])!==JSON.stringify(t.entities??[])&&(this.source?.dispose(),this.source=void 0)}getCardSize(){return Math.ceil((this.config?.height??640)/50)}getGridOptions(){return{columns:"full",rows:Math.ceil((this.config?.height??640)/56),min_columns:6,min_rows:8}}willUpdate(t){!this.hass||!this.config||(this.source||(this.source=new wo(this.config.entities)),(t.has("hass")||t.has("config"))&&this.source.update(this.hass))}disconnectedCallback(){super.disconnectedCallback()}updated(t){t.has("isPanel")&&this.toggleAttribute("is-panel",this.isPanel)}appearanceDefaults(){const t=this.config,e=JSON.stringify([t.background,t.dim,t.glass,t.accent]);return e!==this.lookKey&&(this.lookKey=e,this.look={background:t.background,dim:typeof t.dim=="number"?t.dim/100:void 0,glass:t.glass,accent:t.accent}),this.look}render(){if(!this.config)return d;const e=`--sonora-height:${this.config.height??640}px;${this.config.accent?`--sonora-accent:${this.config.accent};`:""}`,s=this.source?n`<sonora-app
          .source=${this.source}
          storage-key=${`sonora.card.${(this.config.entities??[]).join(",")||"all"}`}
          default-player=${this.config.default_entity??""}
          .appearanceDefaults=${this.appearanceDefaults()}
        ></sonora-app>`:n`<div class="msg">Waiting for Home Assistant…</div>`;return customElements.get("ha-card")?n`<ha-card style=${e}>${s}</ha-card>`:n`<div class="card" style=${e}>${s}</div>`}};B.styles=w`
    :host {
      display: block;
    }
    ha-card,
    .card {
      overflow: hidden;
      border-radius: var(--ha-card-border-radius, 12px);
      background: #121218;
      height: var(--sonora-height);
      border: var(--ha-card-border-width, 1px) solid var(--ha-card-border-color, var(--divider-color, transparent));
      box-sizing: border-box;
    }
    :host([is-panel]) ha-card,
    :host([is-panel]) .card {
      height: calc(100vh - var(--header-height, 56px));
      height: calc(100dvh - var(--header-height, 56px));
      border-radius: 0;
      border: none;
    }
    sonora-app {
      height: 100%;
      min-height: 0;
    }
    .msg {
      padding: 16px;
      color: var(--primary-text-color);
    }
  `;ye([f({attribute:!1})],B.prototype,"hass",2);ye([f({type:Boolean})],B.prototype,"isPanel",2);ye([f({type:Boolean})],B.prototype,"preview",2);ye([y()],B.prototype,"config",2);ye([y()],B.prototype,"source",2);B=ye([k("sonora-card")],B);window.customCards=window.customCards||[];window.customCards.some(t=>t.type==="sonora-card")||window.customCards.push({type:"sonora-card",name:"Sonora",description:"A complete Sonos controller: rooms & grouping, volumes & EQ, favorites, queue, sleep timer and alarms.",preview:!0});console.info(`%c SONORA-CARD %c ${So} `,"color:white;background:#5e5ce6;font-weight:700;border-radius:4px 0 0 4px","color:#5e5ce6;background:#1c1c22;border-radius:0 4px 4px 0");export{B as SonoraCard};
