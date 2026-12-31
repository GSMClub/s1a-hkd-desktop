import os
import sys
import webview

class NullWriter:
    def write(self, text):
        pass
    def flush(self):
        pass

if getattr(sys, 'frozen', False):
    sys.stdout = NullWriter()
    sys.stderr = NullWriter()

class Api:
    def __init__(self):
        self.window = None

    def save_backup(self, content_str, default_filename):
        return self.save_file(content_str, default_filename, False)

    # Comments Added (1/4): Save application backup data to the local executable directory asynchronously to prevent startup thread blocking.
    def save_startup_backup(self, content_str):
        import threading
        def worker():
            try:
                exe_dir = os.path.dirname(sys.executable) if getattr(sys, 'frozen', False) else os.path.dirname(os.path.abspath(__file__))
                backup_path = os.path.join(exe_dir, 'SO_S1A_Backup.json')
                with open(backup_path, 'w', encoding='utf-8') as f:
                    f.write(content_str)
            except Exception as e:
                pass
        
        try:
            threading.Thread(target=worker, daemon=True).start()
            return True
        except Exception as e:
            return False

    # Comments Added (2/4): Load backup data on startup to restore transactions if local storage is reset/empty.
    def load_startup_backup(self):
        try:
            exe_dir = os.path.dirname(sys.executable) if getattr(sys, 'frozen', False) else os.path.dirname(os.path.abspath(__file__))
            backup_path = os.path.join(exe_dir, 'SO_S1A_Backup.json')
            if os.path.exists(backup_path):
                with open(backup_path, 'r', encoding='utf-8') as f:
                    return f.read()
            return None
        except Exception as e:
            print("Failed to load startup backup:", e)
            return None

    def clear_backup_file(self):
        try:
            exe_dir = os.path.dirname(sys.executable) if getattr(sys, 'frozen', False) else os.path.dirname(os.path.abspath(__file__))
            backup_path = os.path.join(exe_dir, 'SO_S1A_Backup.json')
            if os.path.exists(backup_path):
                os.remove(backup_path)
            return True
        except Exception as e:
            print("Failed to delete backup file:", e)
            return False

    def uninstall_tool(self):
        try:
            exe_path = sys.executable if getattr(sys, 'frozen', False) else os.path.abspath(__file__)
            exe_dir = os.path.dirname(exe_path)
            backup_path = os.path.join(exe_dir, 'SO_S1A_Backup.json')
            
            if getattr(sys, 'frozen', False):
                import subprocess
                cmd = f"Start-Sleep -Seconds 2; Remove-Item -Path '{exe_path}' -Force; Remove-Item -Path '{backup_path}' -ErrorAction SilentlyContinue -Force"
                subprocess.Popen(["powershell", "-NoProfile", "-WindowStyle", "Hidden", "-Command", cmd], 
                                 creationflags=0x08000000)
            else:
                if os.path.exists(backup_path):
                    os.remove(backup_path)
            
            if self.window:
                self.window.destroy()
            return True
        except Exception as e:
            print("Failed to uninstall tool:", e)
            return False

    def save_file(self, content, default_filename, is_binary=False):
        # Use Tkinter filedialog to avoid Edge WebView2 thread deadlocks and "Not responding" freezes on Windows.
        try:
            import tkinter as tk
            from tkinter import filedialog
            
            # Initialize hidden Tkinter root
            root = tk.Tk()
            root.withdraw()
            root.attributes('-topmost', True)
            
            if default_filename.endswith('.xlsx'):
                file_types = [('Excel Workbook (*.xlsx)', '*.xlsx'), ('All Files (*.*)', '*.*')]
            elif default_filename.endswith('.csv'):
                file_types = [('CSV UTF-8 (*.csv)', '*.csv'), ('All Files (*.*)', '*.*')]
            elif default_filename.endswith('.json'):
                file_types = [('JSON files (*.json)', '*.json'), ('All Files (*.*)', '*.*')]
            else:
                file_types = [('All Files (*.*)', '*.*')]
                
            file_path = filedialog.asksaveasfilename(
                title="Lưu file",
                initialfile=default_filename,
                filetypes=file_types,
                defaultextension=os.path.splitext(default_filename)[1]
            )
            
            root.destroy()
            
            if file_path:
                if is_binary:
                    import base64
                    binary_data = base64.b64decode(content)
                    with open(file_path, 'wb') as f:
                        f.write(binary_data)
                else:
                    with open(file_path, 'w', encoding='utf-8') as f:
                        f.write(content)
                return True
            return False
        except Exception as e:
            # Fallback to pywebview default file dialog if Tkinter is not available or errors out
            if not self.window:
                return False
            
            if default_filename.endswith('.xlsx'):
                file_types = ('Excel Workbook (*.xlsx)', 'All Files (*.*)')
            elif default_filename.endswith('.csv'):
                file_types = ('CSV UTF-8 (*.csv)', 'All Files (*.*)')
            elif default_filename.endswith('.json'):
                file_types = ('JSON files (*.json)', 'All Files (*.*)')
            else:
                file_types = ('All Files (*.*)',)
                
            result = self.window.create_file_dialog(
                webview.SAVE_DIALOG,
                file_types=file_types,
                save_filename=default_filename
            )
            
            if result:
                file_path = result[0] if isinstance(result, (tuple, list)) else result
                try:
                    if is_binary:
                        import base64
                        binary_data = base64.b64decode(content)
                        with open(file_path, 'wb') as f:
                            f.write(binary_data)
                    else:
                        with open(file_path, 'w', encoding='utf-8') as f:
                            f.write(content)
                    return True
                except Exception as ex:
                    return False
            return False

def get_asset_path(relative_path):
    """
    Get absolute path to resource, works for dev and for PyInstaller
    """
    if hasattr(sys, '_MEIPASS'):
        return os.path.join(sys._MEIPASS, relative_path)
    return os.path.join(os.path.abspath("."), relative_path)

def main():
    # Locate index.html
    html_file = get_asset_path('index.html')
    
    # Fallback to local script folder if not found in current working directory
    if not os.path.exists(html_file):
        script_dir = os.path.dirname(os.path.abspath(__file__))
        html_file = os.path.join(script_dir, 'index.html')

    api = Api()

    # Create the native desktop window using Windows Edge WebView2
    window = webview.create_window(
        title='Mẫu S1a - Hỗ trợ HKD - Cá nhân KD - Á Châu Mobile - Sơn Tây - Hà Nội',
        url=html_file,
        width=850,
        height=750,
        resizable=True,
        min_size=(450, 600),
        js_api=api
    )
    api.window = window

    # Comments Added (3/4): Determine a dedicated, isolated storage path in AppData to prevent browser data locking conflicts.
    appdata_dir = os.environ.get('APPDATA') or os.path.expanduser('~')
    custom_storage_path = os.path.join(appdata_dir, 'SOS1a_App')

    # Comments Added (4/4): Launch with an isolated storage path and serve local assets using pywebview's built-in HTTP server to avoid file:// security blocks.
    webview.start(gui='edgechromium', private_mode=False, storage_path=custom_storage_path, http_server=True)

if __name__ == '__main__':
    main()
