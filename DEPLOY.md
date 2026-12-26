# Deploy
1. Run `npm install && npm run build`, then commit everything (including package-lock.json) and push to GitHub.
2. Amplify console (ap-south-1): Create new app, connect the repo and branch, deploy.
3. Hosting > Rewrites: add source `</^[^.]+$|\.(?!(css|js|png|jpg|webp|svg|txt|xml|ico)$)([^.]+$)/>`, target `/index.html`, type 200.
4. Cognito console: open the user pool, create the owner user by email, add it to group ADMINS.
5. Put social URLs in src/config/siteConfig.ts and push.
6. Hosting > Custom domains: add your domain, then update robots.txt and sitemap.xml.
