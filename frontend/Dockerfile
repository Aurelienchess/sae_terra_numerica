# Étape 1 : Build de l'application React
FROM node:18-alpine as build
WORKDIR /app
COPY package*.json ./
RUN npm install --include=dev
COPY . .
RUN npm run build

# Étape 2 : Serveur Web Nginx pour servir les fichiers
FROM nginx:alpine
# Copie des fichiers buildés (dist) vers le dossier Nginx
COPY --from=build /app/dist /usr/share/nginx/html
# Copie de la configuration Nginx personnalisée
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]  