# Fair Miles Motors website

The live site at https://fairmiles.forestgatemotors.co.uk is the `site/` folder.
The server checks this repository every minute and copies `site/` to `/var/www/fairmiles`.

- Stock comes from `/api/vehicles` on the server (the Auto Trader sync). Only MINIs are shown.
- Enquiry forms post to `/api/contact` on the server.
- Phone, WhatsApp, email and the Stripe deposit link are at the top of `site/app.js`.
