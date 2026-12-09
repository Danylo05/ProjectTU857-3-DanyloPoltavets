Project: Recipe App
Student: Danylo Poltavets C23523819 TU857-3

Prerequisites:
- Node.js (v18 or higher)
- PostgreSQL (v14 or higher)

Setup Instructions:
1. Database Setup:
   - Open pgAdmin or DBeaver.
   - Create a new database named `recipe_app`.
   - Open the `database/database_setup.sql` file, copy all its contents, and run it in the `recipe_app` database. This will create all tables and insert the seed data.

2. Environment Variables:
   - Create a file named `.env` in the root folder.
   - Add the following lines (replace with your actual Postgres password):
     PORT=3000
     DB_HOST=localhost
     DB_PORT=5432
     DB_USER=postgres
     DB_PASSWORD=your_postgres_password
     DB_NAME=recipe_app
     SESSION_SECRET=any_long_random_string_here

3. Install and Run:
   - Open a terminal in the project folder.
   - Run: npm install
   - Run: npm run dev
   - Open your browser and go to: http://localhost:3000

GitHub Repository:
https://github.com/Danylo05/ProjectTU857-3-DanyloPoltavets