#!/usr/bin/env node
/**
 * fedapay_test_webhook.js — Simulateur et Testeur de Webhook FedaPay
 *
 * Permet de forger une payload d'événement FedaPay valide, de calculer sa signature
 * HMAC SHA-256 et d'effectuer la requête HTTP vers un endpoint local ou de staging.
 *
 * Usage :
 *   node .agents/tools/fedapay_test_webhook.js --secret "mon_secret" --url "http://localhost:3000/api/webhooks/fedapay"
 *   node .agents/tools/fedapay_test_webhook.js --status approved --amount 5000 --dry-run
 */

const crypto = require('crypto');
const http = require('http');
const https = require('https');
const { URL } = require('url');

function parseArgs() {
  const args = process.argv.slice(2);
  const params = {
    // Clé secrète de signature : priorité absolue à la variable d'environnement
    secret: process.env.FEDAPAY_WEBHOOK_SECRET || 'secret_test_key_fedapay_placeholder',
    url: 'http://localhost:3000/api/webhooks/fedapay',
    status: 'approved', // 'approved', 'declined', 'canceled', 'transferred'
    amount: 5000,
    currency: 'XOF',
    transactionId: Date.now(),
    customerEmail: 'test.sandbox@example.org', // Donnée fictive pour simulation locale
    customerPhone: '90000001',                 // Numéro de test MTN Bénin sandbox officiel FedaPay
    country: 'bj',
    dryRun: false
  };

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--secret' || arg === '-s') params.secret = args[++i];
    else if (arg === '--url' || arg === '-u') params.url = args[++i];
    else if (arg === '--status') params.status = args[++i];
    else if (arg === '--amount' || arg === '-a') params.amount = parseInt(args[++i], 10);
    else if (arg === '--currency') params.currency = args[++i];
    else if (arg === '--id') params.transactionId = args[++i];
    else if (arg === '--email' || arg === '-e') params.customerEmail = args[++i];
    else if (arg === '--phone' || arg === '-p') params.customerPhone = args[++i];
    else if (arg === '--country' || arg === '-c') params.country = args[++i];
    else if (arg === '--dry-run' || arg === '-d') params.dryRun = true;
    else if (arg === '--help' || arg === '-h') {
      console.log(`
Simulateur de Webhook FedaPay (Outil de Test Local & Staging)
------------------------------------------------------------
Options :
  --secret, -s       Clé secrète webhook FedaPay (défaut : FEDAPAY_WEBHOOK_SECRET ou placeholder test)
  --url, -u          URL de destination du webhook (défaut : http://localhost:3000/api/webhooks/fedapay)
  --status           Statut de la transaction : approved | declined | canceled | transferred (défaut : approved)
  --amount, -a       Montant en entier XOF (défaut : 5000)
  --id               ID de transaction (défaut : horodatage courant)
  --email, -e        Email client fictif de test (défaut : test.sandbox@example.org)
  --phone, -p        Téléphone fictif de test (défaut : 90000001)
  --country, -c      Code pays ISO (défaut : bj)
  --dry-run, -d      Afficher uniquement la payload et le header X-FEDAPAY-SIGNATURE sans émettre de requête HTTP
      `);
      process.exit(0);
    }
  }
  return params;
}

function generatePayload(params) {
  const eventName = `transaction.${params.status}`;
  return JSON.stringify({
    name: eventName,
    entity: 'transaction',
    id: params.transactionId,
    event: eventName,
    // AVERTISSEMENT : Données simulées pour tests d'intégration sandbox
    _test_notice: "DONNÉES FICTIVES DE TEST LOCAL / SANDBOX — NE JAMAIS ENVOYER EN PRODUCTION",
    object: {
      klass: 'v1/transaction',
      id: params.transactionId,
      amount: params.amount,
      currency: { iso: params.currency },
      status: params.status,
      custom_metadata: {
        simulationMode: true,
        source: "protocole-tools-simulator"
      },
      customer: {
        id: 99999,
        email: params.customerEmail,
        phone_number: {
          number: params.customerPhone,
          country: params.country
        }
      },
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    }
  }, null, 2);
}

function calculateSignature(payload, secret) {
  return crypto.createHmac('sha256', secret).update(payload).digest('hex');
}

function main() {
  const params = parseArgs();
  const payload = generatePayload(params);
  const signature = calculateSignature(payload, params.secret);

  console.log('='.repeat(65));
  console.log('⚡ SIMULATEUR DE WEBHOOK FEDAPAY');
  console.log('='.repeat(65));
  console.log(`Statut ciblé      : ${params.status}`);
  console.log(`Montant           : ${params.amount} ${params.currency}`);
  console.log(`Transaction ID    : ${params.transactionId}`);
  console.log(`Signature générée : ${signature}`);
  console.log(`Header attendu    : X-FEDAPAY-SIGNATURE: ${signature}`);
  console.log('-'.repeat(65));

  if (params.dryRun) {
    console.log('\n[MODE DRY-RUN] Payload brute :');
    console.log(payload);
    console.log('\nCommande cURL équivalente :');
    console.log(`curl -X POST "${params.url}" \\\n  -H "Content-Type: application/json" \\\n  -H "X-FEDAPAY-SIGNATURE: ${signature}" \\\n  -d '${payload.replace(/\n/g, '')}'`);
    return;
  }

  console.log(`Envoi vers : ${params.url} ...`);
  const targetUrl = new URL(params.url);
  const client = targetUrl.protocol === 'https:' ? https : http;

  const req = client.request(params.url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(payload),
      'X-FEDAPAY-SIGNATURE': signature,
      'User-Agent': 'FedaPay-Webhook-Simulator/1.0'
    }
  }, (res) => {
    let data = '';
    res.on('data', chunk => { data += chunk; });
    res.on('end', () => {
      console.log(`\nRéponse du serveur : HTTP ${res.statusCode}`);
      if (res.statusCode >= 200 && res.statusCode < 300) {
        console.log('✅ Webhook reçu et validé par votre serveur !');
      } else {
        console.log(`⚠️ Échec de traitement (${res.statusCode}) : ${data}`);
      }
    });
  });

  req.on('error', (err) => {
    console.log(`\n❌ Erreur de connexion vers ${params.url} : ${err.message}`);
    console.log('💡 Conseil : Utilisez --dry-run pour inspecter la requête sans serveur actif.');
  });

  req.write(payload);
  req.end();
}

main();
