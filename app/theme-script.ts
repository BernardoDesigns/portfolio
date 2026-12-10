// Runs in the server-rendered <head>, before first paint. Reads the saved
// choice, accepts only light or dark, and stays silent when storage is blocked.
export const themeScript = `try{var t=localStorage.getItem("theme");if(t==="light"||t==="dark"){document.documentElement.setAttribute("data-theme",t)}}catch(e){}`;
