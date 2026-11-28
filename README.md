# Sarthak Jain Portfolio — Connected V6.4

Static public portfolio for GitHub Pages, connected to a separate private Sarthak Owner Studio.

## Publish
Upload the contents of this folder to the root of the existing GitHub Pages repository. Keep `index.html` at the repository root.

## Owner Studio connection
- `owner-studio-bridge.js` contains the privacy choice and API bridge.
- The bridge is preconfigured for the current Owner Studio deployment: `https://sarthak-owner-studio-bm5b8v08l-sarthak-a6eb.vercel.app`.
- The bridge sends analytics and LUMA conversation records only after visitors choose Allow. Declining does not block the site.
- The private Owner Studio dashboard is not shipped in this public folder.

## Privacy and security
- This is a static client-side website. Its HTML, CSS and JavaScript are publicly inspectable. Do not place private credentials, service-role keys, passwords or confidential business logic here.
- Never put a Supabase service-role/secret key in this folder.
- Do not treat CORS as API authentication. The Owner Studio API restricts browser origins and relies on Supabase RLS for data access. Rate limiting/abuse protection should be added before a high-traffic launch.
- Visitors can decline analytics and conversation storage. Do not ask visitors to share sensitive personal information in LUMA.
- Historical local browser logs are not imported into the central database.

## LUMA
LUMA remains a portfolio-grounded scripted assistant. It is not a generative AI model unless connected to a secure AI backend.
