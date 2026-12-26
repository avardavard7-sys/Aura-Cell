"""Запуск Aura из готовой сборки для Windows.

Поднимает панель (если она ещё не запущена), открывает её в браузере уже
со входом и оставляет значок в области уведомлений. Использует штатные
механизмы Sellbird (sellbird.desktop.tray) и ничего в них не меняет.

  aura_launch.py           обычный запуск
  aura_launch.py --check   только проверить, что панель поднимается (для сборки)
"""

import subprocess
import sys
from pathlib import Path


def main() -> int:
    for stream in (sys.stdout, sys.stderr):
        try:
            stream.reconfigure(encoding="utf-8", errors="replace")
        except (AttributeError, ValueError):
            pass
    check_only = "--check" in sys.argv[1:]
    from sellbird import home
    from sellbird.desktop import tray
    from sellbird.paths import PROJECT_ROOT

    home.seed_home(PROJECT_ROOT, home.bundled_defaults())
    data_dir = Path(PROJECT_ROOT) / "data"
    controller = tray.TrayController(data_dir, port=tray.resolve_port(data_dir, None))

    print("  Aura запускается, подождите несколько секунд...")
    controller.start_dashboard()
    if controller.status().dashboard != "running":
        print("  Панель не ответила. Журнал запуска:")
        print(f"  {data_dir / tray.START_LOG}")
        return 1
    if check_only:
        print("  Панель работает.")
        return 0

    if not controller.open_dashboard():
        print("  Не удалось открыть панель в браузере.")
        return 1
    print("  Панель открыта в браузере. Это окно можно закрыть.")
    # Работа (поиск, письма на проверку, ответы) включается сама, если первая
    # настройка завершена. Письма по умолчанию ждут вашего одобрения.
    try:
        if controller.status().loop != "running":
            answer = controller.start_loop()
            if answer == "Sellbird started.":
                print("  Работа Aura запущена.")
            else:
                print("  Работа пока не запущена: завершите настройку в панели (Настройки).")
    except Exception:
        pass
    print(f"  Ваши данные и настройки: {PROJECT_ROOT}")

    # Значок рядом с часами: открыть панель, запустить и остановить работу.
    pythonw = Path(sys.executable).with_name("pythonw.exe")
    if pythonw.exists():
        flags = getattr(subprocess, "DETACHED_PROCESS", 0) | getattr(subprocess, "CREATE_NEW_PROCESS_GROUP", 0)
        try:
            subprocess.Popen([str(pythonw), "-P", "-m", "sellbird", "tray"],
                             stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL,
                             stderr=subprocess.DEVNULL, creationflags=flags)
        except OSError:
            pass
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except Exception as error:  # показать причину вместо молча закрытого окна
        print(f"  Ошибка запуска: {error}")
        sys.exit(1)
