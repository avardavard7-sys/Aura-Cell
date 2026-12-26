"""Aura's additions: the chat with the agent and the short way to connect mail."""

import yaml
import pytest

from sellbird import agent_policy, aura_routes as A


def test_the_agent_key_cannot_reach_the_chat_or_the_mail_form():
    for method, path in (("POST", "/api/aura/chat"), ("POST", "/api/aura/mail/connect"),
                         ("GET", "/api/aura/mail")):
        assert agent_policy.agent_may(method, path) is False


def test_chat_call_has_no_built_in_tools_and_only_sellbirds_own_server():
    cmd = A.chat_command("claude", "/tmp/x/mcp.json", model="sonnet")
    assert cmd[:2] == ["claude", "-p"]
    assert cmd[cmd.index("--tools") + 1] == ""
    assert "--strict-mcp-config" in cmd and cmd[cmd.index("--mcp-config") + 1] == "/tmp/x/mcp.json"
    assert cmd[cmd.index("--allowedTools") + 1] == "mcp__sellbird"
    assert cmd[cmd.index("--setting-sources") + 1] == ""
    assert "--disable-slash-commands" in cmd and "--no-session-persistence" in cmd
    assert "--safe-mode" not in cmd          # it would switch the MCP server off
    assert cmd[-2:] == ["--model", "sonnet"]
    # Neither the message nor the instructions ride in argv: other local users
    # can read it, and a Windows .cmd shim re-parses it.
    assert "--append-system-prompt" not in cmd and not any(len(part) > 60 for part in cmd)


def test_chat_prompt_keeps_recent_turns_in_order():
    history = [{"role": "user", "text": "one"}, {"role": "aura", "text": "two"},
               {"role": "user", "text": ""}, "junk", {"role": "user", "text": 5}]
    prompt = A.chat_prompt("three", history)
    assert prompt.index("User: one") < prompt.index("Aura: two") < prompt.index("three")
    assert A.chat_prompt("alone", []).endswith("The user's new message:\nalone")
    assert A.chat_prompt("alone", []).startswith(A.CHAT_SYSTEM)   # instructions ride on stdin
    long_history = [{"role": "user", "text": f"m{i}"} for i in range(40)]
    assert "m27" not in A.chat_prompt("x", long_history) and "m28" in A.chat_prompt("x", long_history)


@pytest.mark.parametrize("address, smtp, imap, expected", [
    ("me@gmail.com", "", "", ("smtp.gmail.com", 587, "imap.gmail.com", 993)),
    ("me@mail.ru", "", "", ("smtp.mail.ru", 465, "imap.mail.ru", 993)),
    ("me@YANDEX.KZ", "", "", ("smtp.yandex.ru", 465, "imap.yandex.ru", 993)),
    ("me@firm.kz", "", "", None),                                   # unknown: ask for servers
    ("me@firm.kz", "smtp.firm.kz", "", ("smtp.firm.kz", 465, "imap.firm.kz", 993)),
    ("me@firm.kz", "mx.firm.kz", "in.firm.kz", ("mx.firm.kz", 465, "in.firm.kz", 993)),
    ("me@firm.kz", "bad host", "", None),
    ("me@firm.kz", "smtp.firm.kz", "x;rm", None),
])
def test_mail_servers(address, smtp, imap, expected):
    assert A.mail_servers(address, smtp, imap) == expected


def test_switch_to_smtp_changes_two_values_and_keeps_a_backup(tmp_path):
    config = tmp_path / "sellbird.local.yaml"
    config.write_text(yaml.safe_dump({
        "persona": {"name": "Аня", "email": "old@example.com"},
        "channels": {"email": {"provider": "gmail", "max_daily_sends": 50}},
        "product": {"name": "X"},
    }, allow_unicode=True), encoding="utf-8")
    before = config.read_text(encoding="utf-8")

    A.switch_to_smtp(config, "new@firm.kz")

    data = yaml.safe_load(config.read_text(encoding="utf-8"))
    assert data["channels"]["email"] == {"provider": "smtp", "max_daily_sends": 50}
    assert data["persona"] == {"name": "Аня", "email": "new@firm.kz"}
    assert data["product"] == {"name": "X"}
    assert (tmp_path / "sellbird.local.yaml.bak").read_text(encoding="utf-8") == before


@pytest.mark.asyncio
async def test_a_refused_password_says_to_use_an_app_password(monkeypatch):
    import aiosmtplib

    class Refusing:
        def __init__(self, **kwargs):
            pass

        async def connect(self):
            pass

        async def login(self, user, password):
            raise aiosmtplib.SMTPAuthenticationError(535, "bad credentials for secret-password")

        async def quit(self):
            pass

    monkeypatch.setattr(aiosmtplib, "SMTP", Refusing)
    problem = await A.check_sign_in("me@gmail.com", "secret-password", ("smtp.gmail.com", 587, "imap.gmail.com", 993))
    assert "пароль приложения" in problem and "secret-password" not in problem


def test_save_identity_sets_the_company_and_keeps_the_rest(tmp_path):
    config = tmp_path / "sellbird.local.yaml"
    config.write_text(yaml.safe_dump({"persona": {"name": "Alex", "company": "Your Company", "role": "AE"},
                                      "product": {"name": "X"}}), encoding="utf-8")
    A.save_identity(config, "ТОО Ромашка", "")
    data = yaml.safe_load(config.read_text(encoding="utf-8"))
    assert data["persona"] == {"name": "Alex", "company": "ТОО Ромашка", "role": "AE"}
    assert data["product"] == {"name": "X"} and (tmp_path / "sellbird.local.yaml.bak").exists()
    A.save_identity(config, "ТОО Ромашка", "Айгуль")
    assert yaml.safe_load(config.read_text(encoding="utf-8"))["persona"]["name"] == "Айгуль"


@pytest.mark.parametrize("value, expected", [
    ("  ТОО   Ромашка ", "ТОО Ромашка"), ("a\nb", "a b"), ("x" * 121, None), (5, None), ("a\x00b", None),
])
def test_one_line(value, expected):
    assert A._one_line(value) == expected


@pytest.mark.asyncio
@pytest.mark.parametrize("stdout, expected", [
    (b'{"loggedIn": true, "authMethod": "oauth_token"}', True),
    (b'{"loggedIn": false}', False),
    (b'not json', None), (b'{"loggedIn": "yes"}', None),
])
async def test_claude_signed_in_reads_the_status_json(monkeypatch, stdout, expected):
    import asyncio

    class Process:
        returncode = 0

        async def communicate(self):
            return stdout, b""

    async def fake_exec(*argv, **kwargs):
        assert argv[1:] == ("auth", "status")
        return Process()

    monkeypatch.setattr(asyncio, "create_subprocess_exec", fake_exec)
    assert await A.claude_signed_in("claude") is expected


def test_no_window_only_adds_a_flag_on_windows(monkeypatch):
    from sellbird import claude_runtime
    monkeypatch.setattr(claude_runtime.os, "name", "posix")
    assert claude_runtime.no_window() == {}
    monkeypatch.setattr(claude_runtime.os, "name", "nt")
    assert claude_runtime.no_window() == {"creationflags": 0x08000000}


def test_an_mcp_client_is_never_given_pythonw(tmp_path):
    from sellbird import mcp_install
    (tmp_path / "python.exe").write_bytes(b"")
    (tmp_path / "pythonw.exe").write_bytes(b"")
    assert mcp_install.console_python(str(tmp_path / "pythonw.exe")) == str(tmp_path / "python.exe")
    assert mcp_install.console_python(str(tmp_path / "PythonW.exe")) == str(tmp_path / "python.exe")
    assert mcp_install.console_python(str(tmp_path / "python.exe")) == str(tmp_path / "python.exe")
    assert mcp_install.console_python("/usr/bin/python3") == "/usr/bin/python3"
    lonely = tmp_path / "other"
    lonely.mkdir()
    (lonely / "pythonw.exe").write_bytes(b"")
    assert mcp_install.console_python(str(lonely / "pythonw.exe")) == str(lonely / "pythonw.exe")


def test_clean_reply_drops_what_is_not_for_the_user():
    raw = ("Секунду, проверяю.\n\n<system-reminder>Tools have not been provided.</system-reminder>\n"
           "<br>\ntool_use: Let me check the setup status.\n\n\n\nГотово.")
    assert A.clean_reply(raw) == "Секунду, проверяю.\n\nГотово."
    assert A.clean_reply("Обычный **ответ** с < и > знаками.") == "Обычный **ответ** с < и > знаками."
