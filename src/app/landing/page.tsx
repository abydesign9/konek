import localFont from "next/font/local";
import {HomeMotion} from "./HomeMotion";
import "./homepage.css";

const sora = localFont({src:"../fonts/sora.woff2",variable:"--font-sora",weight:"100 800",display:"swap"});
export const viewport={width:"device-width",initialScale:1,maximumScale:5};
export const metadata={
 title:"Raviion | Money for the life you’re building",
 description:"Explore GBP, USD and EUR transfers to Nigeria, currency wallets, virtual cards, bills and travel eSIMs.",
 alternates:{canonical:"https://konekapp.vercel.app/"},
 openGraph:{images:["https://konekapp.vercel.app/landing/portrait.jpg"]}
};

// Fixed, first-party design markup only. Rates and user input never enter this HTML.
const content = `
<div class="mast">
<header class="wrap">
<div class="row">
<a class="brand" href="#top">
<img alt="" src="/brand/raviion-v7.svg">raviion</a>
<div class="switch">
<a href="#top">Personal</a>
<a href="/business-solutions">Business</a>
</div>
</div>
<button class="menu" aria-label="Navigation" aria-expanded="false" aria-controls="nav">☰</button>
<nav id="nav">
<a class="login" href="/login">Log in</a>
<a class="mobilebiz" style="display:none" href="/business-solutions">Raviion Business</a>
<button aria-controls="products" aria-expanded="false">Products</button>
<div class="pop" id="products" hidden>
<div>
<strong>Money</strong>
<a href="/personal/transfers">Send money</a>
<a href="/personal/wallets">Multi-currency wallets</a>
<a href="/personal/cards">Virtual cards</a>
<a href="/personal/receive">Receive money</a>
<a href="/personal/exchange">Currency exchange</a>
<a href="/personal/local">Local transfers</a>
</div>
<div>
<strong>Bills & mobile</strong>
<a href="/personal/bills">Bills and top-ups</a>
<a href="/personal/airtime">Airtime</a>
<a href="/personal/data">Mobile data</a>
<a href="/personal/electricity">Electricity</a>
<a href="/personal/tv">Television</a>
<a href="/personal/internet">Internet</a>
</div>
<div>
<strong>Travel & study</strong>
<a href="/personal/education">Education payments</a>
<a href="/personal/esim">Travel eSIM</a>
<a href="/personal/top-ups">International top-ups</a>
<a href="/personal/exams">Exam PINs</a>
</div>
</div>
<button aria-controls="resources" aria-expanded="false">Resources</button>
<div class="pop" id="resources" hidden>
<div>
<strong>Explore</strong>
<a href="#start-personal">How it works</a>
<a href="#questions">FAQs</a>
<a href="#coverage">Supported countries</a>
</div>
<div>
<strong>Support</strong>
<a href="/help">Help centre</a>
<a href="/help/videos">Video guides</a>
</div>
<div>
<strong>Company</strong>
<a href="/about">About us</a>
<a href="/company/blog">Blog</a>
<a href="/company/careers">Careers</a>
</div>
</div>
<a href="/pricing">Pricing</a>
</nav>
<div class="actions">
<a href="/login">Log in</a>
<a class="pill" href="/signup">Get started</a>
</div>
</header>
</div>
<main>
<section class="hero">
<div class="wrap">
<div class="copy">
<div class="overline">
<span></span>Raviion Personal</div>
<h1>Money for<br>the life you’re<br>
<em>building.</em>
</h1>
<p>Get paid in pounds, dollars or euros. Send naira home, pay bills and stay connected abroad.</p>
<div class="actions">
<a class="pill" href="/signup">Get started <svg class="arrow" aria-hidden="true" viewBox="0 0 24 24">
<path d="M3 12h17m-7-7 7 7-7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
</svg></a>
<a class="second" href="#coverage">Check rates</a>
</div>
</div>
<div class="visual">
<div class="watermark">
</div>
<img class="portrait" fetchpriority="high" src="/landing/portrait.jpg" alt="A woman in an indigo blazer smiling at her phone">
<div class="orbit" aria-hidden="true">
<i>
</i>
<i>
</i>
<i>
</i>
</div>
<div class="wallet">
<strong>My wallets</strong>
<div><svg class="flag" aria-hidden="true" viewBox="0 0 30 30">
<rect width="30" height="30" fill="#008751"/>
<path stroke="white" stroke-width="10" d="M15 0V30"/>
</svg><svg class="flag" aria-hidden="true" viewBox="0 0 30 30">
<rect width="30" height="30" fill="#183873"/>
<path stroke="white" stroke-width="5" d="M0 4L30 26M0 26L30 4"/>
<path stroke="#cf1633" stroke-width="2" d="M0 4L30 26M0 26L30 4"/>
<path stroke="white" stroke-width="9" d="M15 0V30M0 15H30"/>
<path stroke="#cf1633" stroke-width="5" d="M15 0V30M0 15H30"/>
</svg><svg class="flag" aria-hidden="true" viewBox="0 0 30 30">
<rect width="30" height="30" fill="white"/>
<rect width="30" height="2.31" y="0.0" fill="#b52238"/>
<rect width="30" height="2.31" y="4.615" fill="#b52238"/>
<rect width="30" height="2.31" y="9.23" fill="#b52238"/>
<rect width="30" height="2.31" y="13.845" fill="#b52238"/>
<rect width="30" height="2.31" y="18.46" fill="#b52238"/>
<rect width="30" height="2.31" y="23.075000000000003" fill="#b52238"/>
<rect width="30" height="2.31" y="27.69" fill="#b52238"/>
<rect width="16" height="16" fill="#253868"/>
<circle cx="2" cy="2" r=".7" fill="white"/>
<circle cx="2" cy="5" r=".7" fill="white"/>
<circle cx="2" cy="8" r=".7" fill="white"/>
<circle cx="2" cy="11" r=".7" fill="white"/>
<circle cx="2" cy="14" r=".7" fill="white"/>
<circle cx="5" cy="2" r=".7" fill="white"/>
<circle cx="5" cy="5" r=".7" fill="white"/>
<circle cx="5" cy="8" r=".7" fill="white"/>
<circle cx="5" cy="11" r=".7" fill="white"/>
<circle cx="5" cy="14" r=".7" fill="white"/>
<circle cx="8" cy="2" r=".7" fill="white"/>
<circle cx="8" cy="5" r=".7" fill="white"/>
<circle cx="8" cy="8" r=".7" fill="white"/>
<circle cx="8" cy="11" r=".7" fill="white"/>
<circle cx="8" cy="14" r=".7" fill="white"/>
<circle cx="11" cy="2" r=".7" fill="white"/>
<circle cx="11" cy="5" r=".7" fill="white"/>
<circle cx="11" cy="8" r=".7" fill="white"/>
<circle cx="11" cy="11" r=".7" fill="white"/>
<circle cx="11" cy="14" r=".7" fill="white"/>
<circle cx="14" cy="2" r=".7" fill="white"/>
<circle cx="14" cy="5" r=".7" fill="white"/>
<circle cx="14" cy="8" r=".7" fill="white"/>
<circle cx="14" cy="11" r=".7" fill="white"/>
<circle cx="14" cy="14" r=".7" fill="white"/>
</svg><svg class="flag" viewBox="0 0 30 30" aria-hidden="true">
<rect width="30" height="30" fill="#174499"/>
<circle cx="15" cy="6" r="1.2" fill="#FFDA35" transform="rotate(0 15 15)"/>
<circle cx="15" cy="6" r="1.2" fill="#FFDA35" transform="rotate(30 15 15)"/>
<circle cx="15" cy="6" r="1.2" fill="#FFDA35" transform="rotate(60 15 15)"/>
<circle cx="15" cy="6" r="1.2" fill="#FFDA35" transform="rotate(90 15 15)"/>
<circle cx="15" cy="6" r="1.2" fill="#FFDA35" transform="rotate(120 15 15)"/>
<circle cx="15" cy="6" r="1.2" fill="#FFDA35" transform="rotate(150 15 15)"/>
<circle cx="15" cy="6" r="1.2" fill="#FFDA35" transform="rotate(180 15 15)"/>
<circle cx="15" cy="6" r="1.2" fill="#FFDA35" transform="rotate(210 15 15)"/>
<circle cx="15" cy="6" r="1.2" fill="#FFDA35" transform="rotate(240 15 15)"/>
<circle cx="15" cy="6" r="1.2" fill="#FFDA35" transform="rotate(270 15 15)"/>
<circle cx="15" cy="6" r="1.2" fill="#FFDA35" transform="rotate(300 15 15)"/>
<circle cx="15" cy="6" r="1.2" fill="#FFDA35" transform="rotate(330 15 15)"/>
</svg></div>
</div>
<div class="card" aria-hidden="true">
<div class="between">
<span class="word">
<img alt="" src="/brand/raviion-v7.svg">raviion</span>
<small>VIRTUAL</small>
</div>
<div class="chip">
</div>
<div class="dots"><span>••••</span><span>••••</span><span>••••</span><span>••••</span>
</div>
</div>
</div>
</div>
</section>
<div class="wrap">
<div class="shortcuts" aria-label="Explore services">
<a href="#coverage"><svg width="23" height="23" viewBox="0 0 24 24">
<path stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.7" fill="none" d="M3 11 21 3l-8 18-2-8-8-2Zm8 2L21 3"/>
</svg>Transfers</a>
<a href="/personal/wallets"><svg width="23" height="23" viewBox="0 0 24 24">
<path stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.7" fill="none" d="M20 8H4a2 2 0 0 1 0-4h13v4M2 6v12a2 2 0 0 0 2 2h16V8m0 5h-5v3h5"/>
</svg>Wallets</a>
<a href="#cards"><svg width="23" height="23" viewBox="0 0 24 24">
<path stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.7" fill="none" d="M3 5h18v14H3ZM3 10h18m-14 5h3"/>
</svg>Cards</a>
<a href="/personal/bills"><svg width="23" height="23" viewBox="0 0 24 24">
<path stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.7" fill="none" d="M5 3l3 2 4-2 4 2 3-2v18l-3-2-4 2-4-2-3 2ZM9 9h6m-6 5h4"/>
</svg>Bills</a>
<a href="/personal/esim"><svg width="23" height="23" viewBox="0 0 24 24">
<path stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.7" fill="none" d="M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0m0 0h18m-9-9q-8 9 0 18 8-9 0-18"/>
</svg>Travel eSIM</a>
<a href="/personal/education"><svg width="23" height="23" viewBox="0 0 24 24">
<path stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.7" fill="none" d="M2 9l10-5 10 5-10 5ZM6 12v5q6 5 12 0v-5m4-3v7"/>
</svg>Education</a>
</div>
<section class="calc split" id="coverage">
<div>
<span class="label">International transfers</span>
<h2>Know what<br>gets <em>home.</em>
</h2>
<p>Start with your budget or the amount they need in naira. See the rate, the fee and the total before you send.</p>
<div class="how">
<a class="text" href="/personal/transfers">How transfers work <svg class="arrow" aria-hidden="true" viewBox="0 0 24 24">
<path d="M3 12h17m-7-7 7 7-7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
</svg></a>
<a class="text" href="/pricing">Pricing <svg class="arrow" aria-hidden="true" viewBox="0 0 24 24">
<path d="M3 12h17m-7-7 7 7-7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
</svg></a>
</div>
</div>
<div class="panel">
<div class="between">
<h3>Transfer calculator</h3>
<button id="reset">Reset</button>
</div>
<div class="codes" role="group" aria-label="Sending currency">
<button><svg class="flag" aria-hidden="true" viewBox="0 0 30 30">
<rect width="30" height="30" fill="#183873"/>
<path stroke="white" stroke-width="5" d="M0 4L30 26M0 26L30 4"/>
<path stroke="#cf1633" stroke-width="2" d="M0 4L30 26M0 26L30 4"/>
<path stroke="white" stroke-width="9" d="M15 0V30M0 15H30"/>
<path stroke="#cf1633" stroke-width="5" d="M15 0V30M0 15H30"/>
</svg>GBP</button>
<button><svg class="flag" aria-hidden="true" viewBox="0 0 30 30">
<rect width="30" height="30" fill="white"/>
<rect width="30" height="2.31" y="0.0" fill="#b52238"/>
<rect width="30" height="2.31" y="4.615" fill="#b52238"/>
<rect width="30" height="2.31" y="9.23" fill="#b52238"/>
<rect width="30" height="2.31" y="13.845" fill="#b52238"/>
<rect width="30" height="2.31" y="18.46" fill="#b52238"/>
<rect width="30" height="2.31" y="23.075000000000003" fill="#b52238"/>
<rect width="30" height="2.31" y="27.69" fill="#b52238"/>
<rect width="16" height="16" fill="#253868"/>
<circle cx="2" cy="2" r=".7" fill="white"/>
<circle cx="2" cy="5" r=".7" fill="white"/>
<circle cx="2" cy="8" r=".7" fill="white"/>
<circle cx="2" cy="11" r=".7" fill="white"/>
<circle cx="2" cy="14" r=".7" fill="white"/>
<circle cx="5" cy="2" r=".7" fill="white"/>
<circle cx="5" cy="5" r=".7" fill="white"/>
<circle cx="5" cy="8" r=".7" fill="white"/>
<circle cx="5" cy="11" r=".7" fill="white"/>
<circle cx="5" cy="14" r=".7" fill="white"/>
<circle cx="8" cy="2" r=".7" fill="white"/>
<circle cx="8" cy="5" r=".7" fill="white"/>
<circle cx="8" cy="8" r=".7" fill="white"/>
<circle cx="8" cy="11" r=".7" fill="white"/>
<circle cx="8" cy="14" r=".7" fill="white"/>
<circle cx="11" cy="2" r=".7" fill="white"/>
<circle cx="11" cy="5" r=".7" fill="white"/>
<circle cx="11" cy="8" r=".7" fill="white"/>
<circle cx="11" cy="11" r=".7" fill="white"/>
<circle cx="11" cy="14" r=".7" fill="white"/>
<circle cx="14" cy="2" r=".7" fill="white"/>
<circle cx="14" cy="5" r=".7" fill="white"/>
<circle cx="14" cy="8" r=".7" fill="white"/>
<circle cx="14" cy="11" r=".7" fill="white"/>
<circle cx="14" cy="14" r=".7" fill="white"/>
</svg>USD</button>
<button><svg class="flag" viewBox="0 0 30 30" aria-hidden="true">
<rect width="30" height="30" fill="#174499"/>
<circle cx="15" cy="6" r="1.2" fill="#FFDA35" transform="rotate(0 15 15)"/>
<circle cx="15" cy="6" r="1.2" fill="#FFDA35" transform="rotate(30 15 15)"/>
<circle cx="15" cy="6" r="1.2" fill="#FFDA35" transform="rotate(60 15 15)"/>
<circle cx="15" cy="6" r="1.2" fill="#FFDA35" transform="rotate(90 15 15)"/>
<circle cx="15" cy="6" r="1.2" fill="#FFDA35" transform="rotate(120 15 15)"/>
<circle cx="15" cy="6" r="1.2" fill="#FFDA35" transform="rotate(150 15 15)"/>
<circle cx="15" cy="6" r="1.2" fill="#FFDA35" transform="rotate(180 15 15)"/>
<circle cx="15" cy="6" r="1.2" fill="#FFDA35" transform="rotate(210 15 15)"/>
<circle cx="15" cy="6" r="1.2" fill="#FFDA35" transform="rotate(240 15 15)"/>
<circle cx="15" cy="6" r="1.2" fill="#FFDA35" transform="rotate(270 15 15)"/>
<circle cx="15" cy="6" r="1.2" fill="#FFDA35" transform="rotate(300 15 15)"/>
<circle cx="15" cy="6" r="1.2" fill="#FFDA35" transform="rotate(330 15 15)"/>
</svg>EUR</button>
</div>
<label>You send<div class="between">
<input id="send" inputmode="decimal" aria-label="Amount to send" value="100.00">
<b id="code">GBP</b>
</div>
</label>
<div class="rate">
<span id="r"></span>
<span id="timer"></span>
</div>
<label>Recipient gets<div class="between">
<input id="receive" inputmode="decimal" aria-label="Naira to receive" value="" placeholder="—">
<b><svg class="flag" aria-hidden="true" viewBox="0 0 30 30">
<rect width="30" height="30" fill="#008751"/>
<path stroke="white" stroke-width="10" d="M15 0V30"/>
</svg> NGN</b>
</div>
</label>
<div class="between cost">Transfer fee <span id="charge">—</span>
</div>
<div class="between total">Total you pay <strong id="total">—</strong>
</div>
<output aria-live="polite">
</output>
<a class="pill go" aria-disabled="true" href="/login">Log in to continue →</a>
</div>
</section>
<section class="stories">
<div class="storyhead">
<span class="label">Wherever life takes you</span>
<h2>For life <em>across borders.</em>
</h2>
</div>
<div class="rv-stack">
<article>
<img loading="lazy" src="/landing/family.jpg" alt="">
<div>
<small>01 / 03 &nbsp; · &nbsp; Family</small>
<h3>Be there for<br>your people.</h3>
<p>Send money to a Nigerian bank account for rent, groceries or a family celebration.</p>
<a href="/personal/transfers" class="pill">Send money <svg class="arrow" aria-hidden="true" viewBox="0 0 24 24">
<path d="M3 12h17m-7-7 7 7-7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
</svg></a>
</div>
</article>
<article>
<img loading="lazy" src="/landing/travel.jpg" alt="">
<div>
<small>02 / 03 &nbsp; · &nbsp; Travel eSIM</small>
<h3>Land ready<br>to connect.</h3>
<p>Check device compatibility and compare data plans for your destination before takeoff.</p>
<a href="/personal/esim" class="pill">Explore eSIMs <svg class="arrow" aria-hidden="true" viewBox="0 0 24 24">
<path d="M3 12h17m-7-7 7 7-7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
</svg></a>
</div>
</article>
<article>
<img loading="lazy" src="/landing/student.jpg" alt="">
<div>
<small>03 / 03 &nbsp; · &nbsp; Education</small>
<h3>School fees,<br>sorted.</h3>
<p>Pay tuition with your student reference and keep the receipt for your school.</p>
<a href="/personal/education" class="pill">Explore education <svg class="arrow" aria-hidden="true" viewBox="0 0 24 24">
<path d="M3 12h17m-7-7 7 7-7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
</svg></a>
</div>
</article>
</div>
</section>
<section class="suite">
<div class="storyhead">
<span class="label">Wallets & spending</span>
<h2>Earn abroad. <em>Spend at home.</em>
</h2>
</div>
<div class="earn">
<img loading="lazy" src="/landing/products/receive.jpg" alt="A designer at work in her studio">
<div class="earncopy">
<span class="label">Receive money</span>
<h3>Get paid in<br>your currency.</h3>
<p>Share your account details with clients overseas. Keep your earnings in the currency you choose or convert to naira.</p>
<div class="tabs" role="group" aria-label="Wallet currency">
<button data-wallet="GBP" aria-pressed="false"><svg class="flag" aria-hidden="true" viewBox="0 0 30 30">
<rect width="30" height="30" fill="#183873"/>
<path stroke="white" stroke-width="5" d="M0 4L30 26M0 26L30 4"/>
<path stroke="#cf1633" stroke-width="2" d="M0 4L30 26M0 26L30 4"/>
<path stroke="white" stroke-width="9" d="M15 0V30M0 15H30"/>
<path stroke="#cf1633" stroke-width="5" d="M15 0V30M0 15H30"/>
</svg>GBP</button>
<button data-wallet="USD" aria-pressed="false"><svg class="flag" aria-hidden="true" viewBox="0 0 30 30">
<rect width="30" height="30" fill="white"/>
<rect width="30" height="2.31" y="0.0" fill="#b52238"/>
<rect width="30" height="2.31" y="4.615" fill="#b52238"/>
<rect width="30" height="2.31" y="9.23" fill="#b52238"/>
<rect width="30" height="2.31" y="13.845" fill="#b52238"/>
<rect width="30" height="2.31" y="18.46" fill="#b52238"/>
<rect width="30" height="2.31" y="23.075000000000003" fill="#b52238"/>
<rect width="30" height="2.31" y="27.69" fill="#b52238"/>
<rect width="16" height="16" fill="#253868"/>
<circle cx="2" cy="2" r=".7" fill="white"/>
<circle cx="2" cy="5" r=".7" fill="white"/>
<circle cx="2" cy="8" r=".7" fill="white"/>
<circle cx="2" cy="11" r=".7" fill="white"/>
<circle cx="2" cy="14" r=".7" fill="white"/>
<circle cx="5" cy="2" r=".7" fill="white"/>
<circle cx="5" cy="5" r=".7" fill="white"/>
<circle cx="5" cy="8" r=".7" fill="white"/>
<circle cx="5" cy="11" r=".7" fill="white"/>
<circle cx="5" cy="14" r=".7" fill="white"/>
<circle cx="8" cy="2" r=".7" fill="white"/>
<circle cx="8" cy="5" r=".7" fill="white"/>
<circle cx="8" cy="8" r=".7" fill="white"/>
<circle cx="8" cy="11" r=".7" fill="white"/>
<circle cx="8" cy="14" r=".7" fill="white"/>
<circle cx="11" cy="2" r=".7" fill="white"/>
<circle cx="11" cy="5" r=".7" fill="white"/>
<circle cx="11" cy="8" r=".7" fill="white"/>
<circle cx="11" cy="11" r=".7" fill="white"/>
<circle cx="11" cy="14" r=".7" fill="white"/>
<circle cx="14" cy="2" r=".7" fill="white"/>
<circle cx="14" cy="5" r=".7" fill="white"/>
<circle cx="14" cy="8" r=".7" fill="white"/>
<circle cx="14" cy="11" r=".7" fill="white"/>
<circle cx="14" cy="14" r=".7" fill="white"/>
</svg>USD</button>
<button data-wallet="EUR" aria-pressed="false"><svg class="flag" viewBox="0 0 30 30" aria-hidden="true">
<rect width="30" height="30" fill="#174499"/>
<circle cx="15" cy="6" r="1.2" fill="#FFDA35" transform="rotate(0 15 15)"/>
<circle cx="15" cy="6" r="1.2" fill="#FFDA35" transform="rotate(30 15 15)"/>
<circle cx="15" cy="6" r="1.2" fill="#FFDA35" transform="rotate(60 15 15)"/>
<circle cx="15" cy="6" r="1.2" fill="#FFDA35" transform="rotate(90 15 15)"/>
<circle cx="15" cy="6" r="1.2" fill="#FFDA35" transform="rotate(120 15 15)"/>
<circle cx="15" cy="6" r="1.2" fill="#FFDA35" transform="rotate(150 15 15)"/>
<circle cx="15" cy="6" r="1.2" fill="#FFDA35" transform="rotate(180 15 15)"/>
<circle cx="15" cy="6" r="1.2" fill="#FFDA35" transform="rotate(210 15 15)"/>
<circle cx="15" cy="6" r="1.2" fill="#FFDA35" transform="rotate(240 15 15)"/>
<circle cx="15" cy="6" r="1.2" fill="#FFDA35" transform="rotate(270 15 15)"/>
<circle cx="15" cy="6" r="1.2" fill="#FFDA35" transform="rotate(300 15 15)"/>
<circle cx="15" cy="6" r="1.2" fill="#FFDA35" transform="rotate(330 15 15)"/>
</svg>EUR</button>
<button data-wallet="NGN" aria-pressed="false"><svg class="flag" aria-hidden="true" viewBox="0 0 30 30">
<rect width="30" height="30" fill="#008751"/>
<path stroke="white" stroke-width="10" d="M15 0V30"/>
</svg>NGN</button>
</div>
<div id="walletinfo" aria-live="polite">
</div>
<div class="how">
<a class="text" href="/personal/receive">Receive money <svg class="arrow" aria-hidden="true" viewBox="0 0 24 24">
<path d="M3 12h17m-7-7 7 7-7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
</svg></a>
<a class="text" href="/personal/wallets">View wallets <svg class="arrow" aria-hidden="true" viewBox="0 0 24 24">
<path d="M3 12h17m-7-7 7 7-7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
</svg></a>
</div>
</div>
</div>
<section class="features">
<article id="cards">
<span class="label">Virtual cards</span>
<h2>Your online<br>spending card.</h2>
<p>Shop online, pay for subscriptions and manage your spending limits.</p>
<a class="text" href="/personal/cards">Explore cards <svg class="arrow" aria-hidden="true" viewBox="0 0 24 24">
<path d="M3 12h17m-7-7 7 7-7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
</svg></a>
<div class="art">
<div class="card" aria-hidden="true">
<div class="between">
<span class="word">
<img alt="" src="/brand/raviion-v7.svg">raviion</span>
<small>VIRTUAL</small>
</div>
<div class="chip">
</div>
<div class="dots"><span>••••</span><span>••••</span><span>••••</span><span>••••</span>
</div>
</div>
</div>
</article>
<article>
<span class="label">Everyday bills</span>
<h2>More minutes.<br>More data.</h2>
<p>Top up a line, buy a data bundle or pay your electricity bill from one place.</p>
<div class="links">
<a class="text" href="/personal/airtime">Airtime <svg class="arrow" aria-hidden="true" viewBox="0 0 24 24">
<path d="M3 12h17m-7-7 7 7-7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
</svg></a>
<a class="text" href="/personal/data">Data <svg class="arrow" aria-hidden="true" viewBox="0 0 24 24">
<path d="M3 12h17m-7-7 7 7-7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
</svg></a>
<a class="text" href="/personal/bills">All bills <svg class="arrow" aria-hidden="true" viewBox="0 0 24 24">
<path d="M3 12h17m-7-7 7 7-7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
</svg></a>
</div>
<div class="networks">
<img alt="mtn" src="/brand/telco_mtn.png">
<img alt="airtel" src="/brand/telco_airtel.png">
<img alt="glo" src="/brand/telco_glo.png">
<img alt="9mobile" src="/brand/telco_9mobile.png">
</div>
</article>
</section>
</section>
<section class="protect">
<div>
<div class="badge"><svg viewBox="0 0 24 24" width="28" fill="none" stroke="currentColor" stroke-width="1.7">
<path d="M12 2 3 5v6c0 5 5 9 9 11 4-2 9-6 9-11V5Z M8 11l3 3 5-6"/>
</svg></div>
<h2>Stay in control<br>of <em>your money.</em>
</h2>
<p>Check the recipient, amount and fee before you confirm. Keep your PIN and one-time codes private.</p>
<p>See a payment you don’t recognise? Open Activity, find the reference and contact support.</p>
<a class="pill" href="/help">Get help <svg class="arrow" aria-hidden="true" viewBox="0 0 24 24">
<path d="M3 12h17m-7-7 7 7-7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
</svg></a>
</div>
<img loading="lazy" src="/landing/journal/security.jpg" alt="A customer reviewing her phone at home">
</section>
<section class="biz">
<img loading="lazy" src="/landing/shop.jpg" alt="Shop owner checking orders at the counter">
<div>
<span class="label">Raviion Business</span>
<h2>From first sale<br>to payday.</h2>
<p>Send invoices, follow up on payments and run payroll from your business workspace.</p>
<a class="pill" href="/business-solutions">Explore Business <svg class="arrow" aria-hidden="true" viewBox="0 0 24 24">
<path d="M3 12h17m-7-7 7 7-7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
</svg></a>
</div>
</section>
<section class="block" id="start-personal">
<h2>Get started in <em>three steps.</em>
</h2>
<div class="steps">
<div>
<span>01</span>
<h3>Create your account</h3>
<p>Start with an email address you control. Registration is currently open to residents of Nigeria.</p>
</div>
<div>
<span>02</span>
<h3>Verify your identity</h3>
<p>Follow the checks in your account to see which services are available to you.</p>
</div>
<div>
<span>03</span>
<h3>Check the costs</h3>
<p>Review <a class="text" href="/pricing">pricing</a> and service availability before making plans.</p>
</div>
</div>
</section>
<section class="faq split" id="questions">
<div>
<h2>Your questions,<br>
<em>answered.</em>
</h2>
<a class="text" href="/help">Visit the help centre</a>
</div>
<div>
<details>
<summary>What is Raviion?</summary>
<p>Raviion brings together wallets, online spending, bills and travel services.</p>
</details>
<details>
<summary>Who can sign up?</summary>
<p>New accounts are currently for residents of Nigeria. Registration includes age and identity checks.</p>
</details>
<details>
<summary>Do I need a subscription?</summary>
<p>No. Check the fee for each service separately.</p>
</details>
<details>
<summary>Can I send or receive international payments?</summary>
<p>Choose GBP, EUR or USD to see what your recipient gets in naira. Sign in to view your receiving account details.</p>
</details>
<details>
<summary>How do I compare transfer costs?</summary>
<p>Start with what the recipient needs. Compare the total payable, including fees, for that same amount.</p>
</details>
<details>
<summary>Can I pay tuition or order an eSIM?</summary>
<p>Choose Education to pay school fees or Travel eSIM to check your device and choose a data plan.</p>
</details>
<details>
<summary>Why verify my identity?</summary>
<p>Identity checks help protect your account and establish which services you can use.</p>
</details>
<details>
<summary>How do I follow up on a delayed payment?</summary>
<p>Check Activity first. Contact support through Help with the reference and date before you try again. Never include a PIN or password.</p>
</details>
</div>
</section>
<section class="end">
<h2>Make your next move.</h2>
<a class="pill" href="/signup">Create your account <svg class="arrow" aria-hidden="true" viewBox="0 0 24 24">
<path d="M3 12h17m-7-7 7 7-7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
</svg></a>
<br>
<a class="text" href="/business-solutions">Wherever life takes you Business →</a>
</section>
</div>
</main>
<footer>
<div class="wrap">
<div class="cols">
<a class="brand" href="#top">
<img alt="" src="/brand/raviion-v7.svg">raviion</a> <div>
<strong>Services</strong>
<a href="/personal">Personal</a>
<a href="/business-solutions">Business</a>
<a href="/connectivity">Connectivity</a>
<a href="/pricing">Pricing</a>
</div>
<div>
<strong>Company</strong>
<a href="/about">About us</a>
<a href="/company/careers">Careers</a>
<a href="/company/blog">Blog</a>
</div>
<div>
<strong>Community</strong>
<a href="/referrals">Referrals</a>
<a href="/ambassadors">Campus Ambassadors</a>
<a href="/influencers">Influencers</a>
<a href="/creator-club">Creator Club</a>
</div>
<div>
<strong>Support</strong>
<a href="/help">Help Centre</a>
<a href="/faq">FAQs</a>
<a href="/help/videos">Video Guides</a>
<a href="/signup">Get started</a>
</div>
</div>
<div class="between legal">© 2027 Raviion<div class="links">
<a href="/terms">Terms</a>
<a href="/privacy">Privacy</a>
</div>
</div>
</div>
</footer>
`;
export default function Page(){
 return <div className={sora.variable}>
    <div id="top" className="rv4" dangerouslySetInnerHTML={{__html:content}} />
    <HomeMotion/>
 </div>;
}
