# BloomTrip – Backend

## Project Description

The BloomTrip backend is responsible for managing the application's data and server-side operations. It handles user authentication, travel stories, and communication between the frontend and the database.

## Technologies Used

- **Node.js:** JavaScript runtime environment.
- **Express.js:** Backend framework used to create API routes.
- **MongoDB:** NoSQL database used to store application data.
- **Mongoose:** Used to interact with MongoDB.
- **JWT (JSON Web Token):** Used for user authentication and authorization.
- **Bcrypt:** Used to securely hash user passwords.
- **Multer:** Used to handle image uploads.
- **Cloudinary:** Used for storing and managing images.
- **Axios:** Used on the frontend to communicate with the backend.

## Main Features

- User registration and login.
- Secure authentication.
- Create, edit, and delete travel stories.
- Upload and manage travel images.
- Retrieve and display travel stories.
- Connect the application to MongoDB.

## Installation and Setup

### 1. Clone the repository

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
```

### 2. Navigate to the backend folder

```bash
cd backend
```

### 3. Install dependencies

```bash
npm install
```

### 4. Configure environment variables

Create a `.env` file in the backend folder and add the required environment variables:

```env
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_secret_key
```

Add any additional variables required by your project, such as Cloudinary credentials and the server port.

### 5. Start the backend server

```bash
npm start
```

If your project uses nodemon:

```bash
npm run dev
```

The backend server will run on the configured port (for example, http://localhost:8000).

## Project Structure

- **config/** – Database and application configuration.
- **controllers/** – Handles the application logic.
- **models/** – Defines MongoDB data models.
- **routes/** – Defines API endpoints.
- **middleware/** – Handles authentication and other request processing.
- **server.js** – Main entry point of the backend application.

## Security

Environment variables are stored in a `.env` file and should never be uploaded to GitHub. Make sure `.env` is included in `.gitignore`.

## Author

BloomTrip Project