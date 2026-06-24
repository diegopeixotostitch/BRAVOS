using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Windows.Forms;
using System.Threading;

public class FutebolBravosLauncher : ApplicationContext {
    private NotifyIcon trayIcon;
    private ContextMenuStrip trayMenu;
    private Process nodeProcess;
    private string logPath;
    private static Mutex singleInstanceMutex = null;

    [STAThread]
    public static void Main() {
        // Prevent multiple instances from running
        bool createdNew;
        singleInstanceMutex = new Mutex(true, "FutebolDosBravosSingleInstanceMutex", out createdNew);
        if (!createdNew) {
            MessageBox.Show("O Futebol dos Bravos já está em execução no sistema tray.", "Futebol dos Bravos", MessageBoxButtons.OK, MessageBoxIcon.Information);
            return;
        }

        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        Application.Run(new FutebolBravosLauncher());
    }

    public FutebolBravosLauncher() {
        logPath = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "server.log");

        // Clear previous log on startup
        try {
            if (File.Exists(logPath)) {
                File.Delete(logPath);
            }
        } catch {}

        // Set up context menu
        trayMenu = new ContextMenuStrip();
        
        ToolStripMenuItem openItem = new ToolStripMenuItem("Abrir Futebol dos Bravos");
        openItem.Font = new Font(openItem.Font, FontStyle.Bold);
        openItem.Click += OnOpen;
        
        ToolStripMenuItem restartItem = new ToolStripMenuItem("Reiniciar Servidor");
        restartItem.Click += OnRestart;

        ToolStripMenuItem exitItem = new ToolStripMenuItem("Sair");
        exitItem.Click += OnExit;

        trayMenu.Items.Add(openItem);
        trayMenu.Items.Add(restartItem);
        trayMenu.Items.Add(new ToolStripSeparator());
        trayMenu.Items.Add(exitItem);

        // Set up tray icon
        trayIcon = new NotifyIcon();
        trayIcon.Text = "Futebol dos Bravos - Servidor Ativo";
        trayIcon.Icon = CreateDynamicIcon();
        trayIcon.ContextMenuStrip = trayMenu;
        trayIcon.Visible = true;

        // Double click opens the web app
        trayIcon.DoubleClick += OnOpen;

        // Start node process
        StartNodeProcess();

        // Show a brief tip to the user that it started in the tray
        trayIcon.ShowBalloonTip(3000, "Futebol dos Bravos", "O servidor iniciou em segundo plano. Clique duas vezes aqui para abrir!", ToolTipIcon.Info);
    }

    private Icon CreateDynamicIcon() {
        try {
            return Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        } catch {
            try {
                using (Bitmap bmp = new Bitmap(16, 16)) {
                    using (Graphics g = Graphics.FromImage(bmp)) {
                        g.Clear(Color.Transparent);
                        
                        // Draw green glowing circle for Futebol dos Bravos
                        using (Brush brush = new SolidBrush(Color.FromArgb(0, 155, 58))) {
                            g.FillEllipse(brush, 0, 0, 15, 15);
                        }
                        
                        // Draw yellow border
                        using (Pen pen = new Pen(Color.FromArgb(254, 223, 0), 1.5f)) {
                            g.DrawEllipse(pen, 0, 0, 15, 15);
                        }
                        
                        // Draw bold white 'F' in the center
                        using (Font font = new Font("Segoe UI", 8, FontStyle.Bold)) {
                            using (Brush textBrush = new SolidBrush(Color.White)) {
                                g.DrawString("F", font, textBrush, 3, 1);
                            }
                        }
                    }
                    return Icon.FromHandle(bmp.GetHicon());
                }
            } catch {
                return SystemIcons.Application;
            }
        }
    }

    private void StartNodeProcess() {
        try {
            string baseDir = AppDomain.CurrentDomain.BaseDirectory;
            string nodePath = Path.Combine(baseDir, "bin", "node.exe");
            string scriptPath = Path.Combine(baseDir, "dist", "server.cjs");

            if (!File.Exists(nodePath)) {
                MessageBox.Show("Executável do Node não encontrado em: " + nodePath, "Erro Futebol dos Bravos", MessageBoxButtons.OK, MessageBoxIcon.Error);
                ExitLauncher();
                return;
            }

            if (!File.Exists(scriptPath)) {
                MessageBox.Show("Script do servidor não encontrado em: " + scriptPath, "Erro Futebol dos Bravos", MessageBoxButtons.OK, MessageBoxIcon.Error);
                ExitLauncher();
                return;
            }

            ProcessStartInfo psi = new ProcessStartInfo();
            psi.FileName = nodePath;
            psi.Arguments = "\"" + scriptPath + "\"";
            psi.WorkingDirectory = baseDir;
            psi.CreateNoWindow = true;
            psi.UseShellExecute = false;
            psi.RedirectStandardOutput = true;
            psi.RedirectStandardError = true;
            
            // Inject Environment Variables
            psi.EnvironmentVariables["NODE_ENV"] = "production";
            psi.EnvironmentVariables["OPEN_BROWSER"] = "true";

            nodeProcess = new Process();
            nodeProcess.StartInfo = psi;
            nodeProcess.EnableRaisingEvents = true;
            
            // Write standard output and error to the log file in real-time
            nodeProcess.OutputDataReceived += (sender, args) => LogText(args.Data);
            nodeProcess.ErrorDataReceived += (sender, args) => LogText(args.Data);

            nodeProcess.Start();
            nodeProcess.BeginOutputReadLine();
            nodeProcess.BeginErrorReadLine();
        }
        catch (Exception ex) {
            MessageBox.Show("Falha ao iniciar o servidor Node.js: " + ex.Message, "Erro Futebol dos Bravos", MessageBoxButtons.OK, MessageBoxIcon.Error);
            ExitLauncher();
        }
    }

    private void StopNodeProcess() {
        if (nodeProcess != null && !nodeProcess.HasExited) {
            try {
                nodeProcess.Kill();
                nodeProcess.WaitForExit(1000);
            }
            catch {}
        }
    }

    private void LogText(string text) {
        if (string.IsNullOrEmpty(text)) return;
        try {
            File.AppendAllText(logPath, "[" + DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss") + "] " + text + Environment.NewLine);
        }
        catch {}
    }

    private void OnOpen(object sender, EventArgs e) {
        try {
            Process.Start(new ProcessStartInfo("http://localhost:3000") { UseShellExecute = true });
        }
        catch (Exception ex) {
            MessageBox.Show("Erro ao abrir o navegador: " + ex.Message, "Erro", MessageBoxButtons.OK, MessageBoxIcon.Warning);
        }
    }

    private void OnRestart(object sender, EventArgs e) {
        StopNodeProcess();
        Thread.Sleep(800);
        StartNodeProcess();
        trayIcon.ShowBalloonTip(2000, "Futebol dos Bravos", "O servidor foi reiniciado com sucesso!", ToolTipIcon.Info);
    }

    private void OnExit(object sender, EventArgs e) {
        ExitLauncher();
    }

    private void ExitLauncher() {
        StopNodeProcess();
        if (trayIcon != null) {
            trayIcon.Visible = false;
            trayIcon.Dispose();
        }
        if (singleInstanceMutex != null) {
            try {
                singleInstanceMutex.ReleaseMutex();
            } catch {}
            singleInstanceMutex.Dispose();
        }
        ExitThread();
    }
}
