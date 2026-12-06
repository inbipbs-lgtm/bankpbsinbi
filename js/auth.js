window.Auth = {
  async login(usernameOrEmail, password) {
    let email = usernameOrEmail.trim().toLowerCase();
    if (!email.includes('@')) {
      email = `${email}@bankpbsinbi.test`;
    }

    const { data, error } = await window.sb.auth.signInWithPassword({
      email: email,
      password: password
    });

    if (error) throw new Error('Gagal masuk: ' + error.message);
    return await this.loadProfile();
  },

  async loadProfile() {
    const { data: { user } } = await window.sb.auth.getUser();
    if (!user) return null;

    const { data: profile, error } = await window.sb
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .single();

    if (error || !profile) {
      return {
        id: user.id,
        full_name: user.email.split('@')[0].toUpperCase(),
        role: user.email.split('@')[0]
      };
    }
    return profile;
  },

  async logout() {
    await window.sb.auth.signOut();
    window.location.reload();
  }
};
