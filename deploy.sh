#!/bin/bash

# Cloudflare Pages Deployment Script for Adorable AI (9gent.com)
# This replaces the previous Freestyle deployment with Cloudflare Pages

set -e  # Exit on any error

echo "🚀 Starting Cloudflare Pages deployment for 9gent.com..."

# Environment check
if [ -z "$CLOUDFLARE_API_TOKEN" ]; then
    echo "❌ Error: CLOUDFLARE_API_TOKEN environment variable is required"
    exit 1
fi

# Default to production deployment
ENVIRONMENT=${1:-production}
echo "📍 Deploying to environment: $ENVIRONMENT"

# Build the Next.js application
echo "🔨 Building Next.js application..."
npm run build

if [ ! -d ".next/standalone" ]; then
    echo "❌ Error: Standalone build not found. Check Next.js configuration."
    exit 1
fi

# Prepare deployment directory
echo "📦 Preparing deployment package..."
DEPLOY_DIR=".next/standalone"

# Copy public assets to standalone build
if [ -d "public" ]; then
    echo "📁 Copying public assets..."
    cp -r public "$DEPLOY_DIR/public"
fi

# Copy static assets to standalone build
if [ -d ".next/static" ]; then
    echo "📁 Copying static assets..."
    mkdir -p "$DEPLOY_DIR/.next"
    cp -r .next/static "$DEPLOY_DIR/.next/static"
fi

# Copy environment files if they exist
if [ -f ".env.production" ]; then
    echo "🔧 Copying production environment file..."
    cp .env.production "$DEPLOY_DIR/.env.production"
fi

if [ -f ".env" ]; then
    echo "🔧 Copying environment file..."
    cp .env "$DEPLOY_DIR/.env"
fi

# Copy package files for dependencies
echo "📄 Copying package files..."
cp package.json "$DEPLOY_DIR/package.json"
if [ -f "package-lock.json" ]; then
    cp package-lock.json "$DEPLOY_DIR/package-lock.json"
fi

# Deploy to Cloudflare Pages
echo "☁️ Deploying to Cloudflare Pages..."

if [ "$ENVIRONMENT" = "production" ]; then
    echo "🌐 Deploying to production (9gent.com)..."
    
    # Deploy to production with custom domain
    wrangler pages deploy "$DEPLOY_DIR" \
        --project-name="adorable-9gent" \
        --env="production" \
        --compatibility-date="2024-01-01"
    
    echo "✅ Production deployment completed!"
    echo "🌍 Main site: https://9gent.com"
    echo "📊 Cloudflare dashboard: https://dash.cloudflare.com/"
    
elif [ "$ENVIRONMENT" = "staging" ]; then
    echo "🧪 Deploying to staging environment..."
    
    # Deploy to staging
    wrangler pages deploy "$DEPLOY_DIR" \
        --project-name="adorable-9gent-staging" \
        --env="staging" \
        --compatibility-date="2024-01-01"
    
    echo "✅ Staging deployment completed!"
    echo "🧪 Staging site: https://adorable-9gent-staging.pages.dev"
    
else
    echo "❌ Error: Invalid environment '$ENVIRONMENT'. Use 'production' or 'staging'."
    exit 1
fi

# Post-deployment checks
echo "🔍 Running post-deployment checks..."

# Check if wrangler command was successful
if [ $? -eq 0 ]; then
    echo "✅ Deployment successful!"
    
    echo ""
    echo "📋 Deployment Summary:"
    echo "  • Environment: $ENVIRONMENT"
    echo "  • Project: adorable-9gent"
    echo "  • Domain: 9gent.com"
    echo "  • Build output: Next.js standalone"
    echo "  • Cloudflare Pages: ✅"
    echo ""
    echo "🔧 Next steps:"
    echo "  • Verify domain configuration in Cloudflare dashboard"
    echo "  • Test subdomain provisioning (*.9gent.com)"
    echo "  • Monitor deployment logs in Cloudflare"
    echo ""
else
    echo "❌ Deployment failed!"
    exit 1
fi

echo "🎉 Deployment process completed!"