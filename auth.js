const Auth = {
    // No init needed for server backend (seeded on server start)

    async login(username, password) {
        username = username.trim();
        password = password.trim();

        try {
            const response = await fetch('/api/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, password })
            });

            const data = await response.json();

            if (data.success) {
                sessionStorage.setItem('currentUser', data.user.username);
                return { success: true };
            } else {
                console.warn('Login failed:', data.message);
                return { success: false, message: data.message };
            }
        } catch (e) {
            console.error('Login error', e);
            return { success: false, message: 'Server error: ' + (e.message || e) };
        }
    },

    logout() {
        sessionStorage.removeItem('currentUser');
        window.location.href = 'login.html';
    },

    getCurrentUser() {
        return sessionStorage.getItem('currentUser');
    },

    checkAuth() {
        if (!this.getCurrentUser()) {
            window.location.href = 'login.html';
        }
    },

    async getUsers() {
        try {
            const response = await fetch('/api/users');
            return await response.json();
        } catch (e) {
            return [];
        }
    },

    async changePassword(oldPwd, newPwd) {
        const currentUser = this.getCurrentUser();
        if (!currentUser) return { success: false, message: 'Not logged in' };

        try {
            const response = await fetch('/api/change-password', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username: currentUser, oldPassword: oldPwd, newPassword: newPwd })
            });
            return await response.json();
        } catch (e) {
            return { success: false, message: 'Server error' };
        }
    }
};

// Auth.init() removed (server handled)
