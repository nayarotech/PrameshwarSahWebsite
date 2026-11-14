# Client portrait originals

The five original client photographs are stored here and imported into the CMS.
Optimized WebP copies use the existing media storage integration; the originals
are preserved. No generated substitutes or background replacements are used.

Homepage: `image4.jpeg`, without sunglasses and with hands in namaste.
Profile: `image2.jpeg`. Homepage photo selection: `image3.jpeg`, `image5.jpeg`,
and `image1.jpeg`. These selections can be changed in CMS Settings.

Run `npm run photos:import` after configuring the intended database and storage
environment to import the originals. Import uses content hashes to reuse existing
media records. The script updates the published portrait selections at the client's
request and records an audit entry; a local settings backup is preserved under `.local/`.

The corrected Nepali identity is **प्रमेश्वर प्रसाद साह**.
