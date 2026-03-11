# Use Node.js 18 as base image (includes npm)
FROM node:18-alpine

# Install Python and pip
RUN apk add --no-cache python3 py3-pip

# Set working directory
WORKDIR /app

# Copy package.json and package-lock.json (if available)
COPY package*.json ./

# Install Node.js dependencies
RUN npm install

# Install Python dependencies
RUN pip3 install --no-cache-dir pdf2docx

# Copy application files
COPY . .

# Create uploads directory
RUN mkdir -p uploads

# Expose port 3000
EXPOSE 3000

# Command to run the application
CMD ["node", "server.js"]