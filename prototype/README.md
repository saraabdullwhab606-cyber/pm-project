# SportSphere

A responsive, interactive static web prototype packaged for Netlify. It turns the supplied SportSphere screen prototype into a navigable browser application with working demo interactions.

## Deploy to Netlify

1. Open Netlify and choose **Add new site → Deploy manually**.
2. Open [Netlify Drop](https://app.netlify.com/drop) and drop this ZIP (or unzip it and drop the `SportSphere-Netlify` folder).
3. Netlify will serve `index.html`. No build command, framework installation, environment variables or server function is required.

The included `netlify.toml` and `_redirects` handle static publishing and client-side routes.

## Included screens and flows

- Public landing page and role-based sign-up
- Demo login for athlete, scout, club and admin workspaces
- Athlete dashboard and editable athlete profile
- Public athlete profile with stats, achievements and sample video previews
- Athlete discovery with text search, sport, position, age and location filters
- Shortlisting, notes and player comparison
- Opportunities browse, filtering, applications and opportunity publishing
- Conversations with local message sending
- Admin verification review and moderation-report actions

## Important prototype limits

This is a front-end demo, not a production service. State changes are saved in the visitor's browser using `localStorage`. There is no real account authentication, database, email delivery, video hosting, file upload, document verification, notification service or server-side moderation. Demo actions do not affect real users or organisations. File selection in the profile editor is only displayed locally and is not uploaded. Do not enter real passwords or sensitive personal information.

Barlow and Barlow Condensed are loaded from Google Fonts with system fallbacks, so the site can still render without them if the network blocks Google Fonts.
