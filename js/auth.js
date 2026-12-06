window.Auth = {
  currentUser: null,
  currentProfile: null,

  async login(usernameInput, password) {
    const cleanUser = (usernameInput || '').trim().toLowerCase();
    if (!cleanUser || !password) throw new Error('Username dan sandi wajib diisi.');
    const email = cleanUser.includes('@')
      ? cleanUser
      : `${cleanUser}@${window.APP_CONFIG.EMAIL_DOMAIN}`;

    const { data, error } = await window.sb.auth.signInWithPassword({ email, password });
    if (error) throw new Error('Login gagal: periksa username atau sandi (inbi1234).');

    this.currentUser = data.user;
    await this.loadProfile();
    return this.currentProfile;
  },

  async loadProfile() {
    const { data: sessionData } = await window.sb.auth.getSession();
    const user = sessionData?.session?.user;
    if (!user) return null;

    this.currentUser = user;
    const { data: profile, error } = await window.sb
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .single();

    if (error || !profile) throw new Error('Profil jabatan pegawai tidak ditemukan.');
    this.currentProfile = profile;
    return profile;
  },

  async logout() {
    await window.sb.auth.signOut();
    this.currentUser = null;
    this.currentProfile = null;
    location.reload();
  }
};
