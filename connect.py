"""Interactive, session-only setup for the local gateway. No credential files."""

import getpass
import json
import os
import warnings
from urllib.parse import urlsplit

from backend.catalog import BASES, FIELDS, LOCAL, custom_url, validate_model


def secret(label):
    # Avoid getpass falling back to an echoing input stream.
    with warnings.catch_warnings():
        warnings.simplefilter("error", getpass.GetPassWarning)
        try:
            return getpass.getpass(label)
        except getpass.GetPassWarning:
            raise ValueError("A terminal with hidden input is required.") from None


def configure(names):
    supported = {n.lower(): n for n in (*BASES, "Custom")}
    if (
        not names
        or len(names) > 32
        or any(name.lower() not in supported for name in names)
    ):
        raise ValueError("Choose 1–32 routes from " + ", ".join(supported.values()))
    print(
        "LIVE SESSION · Requests may cost money. Approve only interchangeable text models."
    )
    print(
        "Automatic routing can send the same input to any selected destination, including on retry."
    )
    print(
        "For private local requests, select only local servers or pin a single alias."
    )
    specs = []
    counts = {}
    config = {}
    for item in names:
        name = supported[item.lower()]
        count = counts[name] = counts.get(name, 0) + 1
        alias = name + (str(count) if count > 1 else "")
        spec = {"provider": name, "alias": alias}
        if name == "Custom":
            print(
                "Use only a trusted OpenAI-compatible base URL. Never include a secret in it."
            )
            spec["base_url"] = input("Base URL (without /chat/completions): ").strip()
            url = custom_url(spec["base_url"])
            print("Destination:", url)
            optional = urlsplit(url).hostname in ("localhost", "127.0.0.1")
            field = (
                input("Token field [max_tokens] or max_completion_tokens: ").strip()
                or "max_tokens"
            )
            if field not in FIELDS:
                raise ValueError("Unsupported token field.")
            spec["token_field"] = field
            key_name = "QP_" + alias.upper() + "_API_KEY"
        else:
            print(alias, "→", BASES[name])
            optional = name in LOCAL
            key_name = name.upper() + "_API_KEY"
        spec["model"] = validate_model(input("Approved model ID (not a key): ").strip())
        if key_name not in config:
            key = secret(
                alias + " API key" + (" (Enter for none)" if optional else "") + ": "
            ).strip()
            if not key and not optional:
                raise ValueError("A key is required for this destination.")
            config[key_name] = key
        specs.append(spec)
    if (
        input("Approve these routes for this session? Type CONNECT: ").strip()
        != "CONNECT"
    ):
        raise ValueError("Cancelled. No server started.")
    admin = secret(
        "Choose a private console token (32+ characters, used to unlock the browser): "
    )
    if (
        len(admin) < 32
        or not admin.isascii()
        or not admin.isprintable()
        or admin.strip() != admin
    ):
        raise ValueError(
            "Use 32+ printable ASCII characters with no surrounding spaces."
        )
    if admin in config.values():
        raise ValueError("Choose a separate console token.")
    return dict(
        os.environ,
        **config,
        QP_ADMIN=admin,
        QP_ROUTES=json.dumps(specs),
        QP_MODE="live",
        PYTHON_DOTENV_DISABLED="1",
    )
