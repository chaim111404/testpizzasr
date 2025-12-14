/**
 * DEMO Orders + SSE (no DB)
 * - POST /api/order  -> create order
 * - GET  /api/orders -> list orders
 * - GET  /api/events -> SSE stream (push new orders)
 * - static files in /public: client.html, admin.html
 */

 const express = require("express");
 const path = require("path");
 
 const app = express();
 app.use(express.json());
 
 // In-memory store (resets when server restarts)
 const orders = [];
 let nextId = 1;
 
 // Keep all SSE clients here
 const sseClients = new Set();
 
 function sendSse(res, eventName, dataObj) {
   // SSE format: event: <name>\ndata: <json>\n\n
   res.write(`event: ${eventName}\n`);
   res.write(`data: ${JSON.stringify(dataObj)}\n\n`);
 }
 
 app.get("/api/events", (req, res) => {
   // Required headers for SSE
   res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
   res.setHeader("Cache-Control", "no-cache, no-transform");
   res.setHeader("Connection", "keep-alive");
 
   // For some proxies; harmless locally
   res.flushHeaders?.();
 
   // Send a hello so client knows it's connected
   sendSse(res, "hello", { ok: true, ts: Date.now() });
 
   sseClients.add(res);
 
   req.on("close", () => {
     sseClients.delete(res);
   });
 });
 
 app.get("/api/orders", (req, res) => {
   res.json({ ok: true, orders });
 });
 
 app.post("/api/order", (req, res) => {
   const { name, phone, address, product, qty } = req.body || {};
 
   // Tiny validation
   if (!name || !phone || !address || !product || !qty) {
     return res.status(400).json({ ok: false, error: "Missing fields" });
   }
 
   const order = {
     id: nextId++,
     createdAt: new Date().toISOString(),
     name: String(name).trim(),
     phone: String(phone).trim(),
     address: String(address).trim(),
     product: String(product).trim(),
     qty: Number(qty),
   };
 
   orders.unshift(order);
 
   // Push to all connected admins via SSE
   for (const clientRes of sseClients) {
     sendSse(clientRes, "new_order", order);
   }
 
   res.json({ ok: true, order });
 });
 
 // Serve the two "sites"
 app.use(express.static(path.join(__dirname, "public")));
 
 const PORT = process.env.PORT || 3000;
 app.listen(PORT, () => console.log("Server running on port", PORT));
 