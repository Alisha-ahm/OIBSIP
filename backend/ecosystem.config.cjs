module.exports = {
  apps: [
    {
      name: 'pizza-backend',
      script: 'server.js',
      cwd: '/home/user/webapp/backend',
      env: {
        NODE_ENV: 'development',
      },
      watch: false,
      instances: 1,
      exec_mode: 'fork',
    },
  ],
};
