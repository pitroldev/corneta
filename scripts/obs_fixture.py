"""Write a synthetic OBS profile and scene in a disposable configuration directory."""

import json
import secrets


def prepare_profile(config, work, *, legacy=False):
    user_root = work / "OBS user settings"
    profile_root = work / "OBS profiles"
    user = user_root / "obs-studio"
    profile = (
        config if legacy else profile_root / "obs-studio"
    ) / "basic/profiles/Corneta"
    scenes = config / "basic/scenes"
    websocket = config / "plugin_config/obs-websocket"
    for directory in (user, profile, scenes, websocket):
        directory.mkdir(parents=True)
    global_settings = (
        "[General]\nEnableAutoUpdates=false\nMacOSPermissionsDialogLastShown=1\n"
    )
    selection = (
        "[Basic]\nProfile=Corneta\nProfileDir=Corneta\n"
        "SceneCollection=Corneta fixture\nSceneCollectionFile=Corneta\n"
    )
    password = secrets.token_urlsafe(24)
    if legacy:
        global_settings += (
            f"FirstRun=true\n{selection}\n[OBSWebSocket]\nServerEnabled=true\n"
            f"ServerPort=17455\nAuthRequired=true\nServerPassword={password}\n"
        )
    else:
        global_settings += f"[Locations]\nConfiguration={user_root}\nProfiles={profile_root}\n"
        (user / "user.ini").write_text(f"[General]\nFirstRun=true\n{selection}")
        (websocket / "config.json").write_text(
            json.dumps(
                {
                    "first_load": False,
                    "server_enabled": True,
                    "alerts_enabled": False,
                    "auth_required": True,
                    "server_port": 17455,
                    "server_password": password,
                }
            )
        )
    (config / "global.ini").write_text(global_settings)
    (profile / "basic.ini").write_text(
        "[General]\nName=Corneta\n[Video]\nBaseCX=320\nBaseCY=180\nOutputCX=320\nOutputCY=180\n"
        "FPSType=0\nFPSCommon=30\n[Output]\nMode=Simple\n[SimpleOutput]\nStreamEncoder=x264\nVBitrate=800\n"
    )
    scene = "Corneta fixture"
    media = "Synthetic video and tone"
    (scenes / "Corneta.json").write_text(
        json.dumps(
            {
                "name": scene,
                "current_scene": scene,
                "current_program_scene": scene,
                "scene_order": [{"name": scene}],
                "sources": [
                    {
                        "name": media,
                        "id": "ffmpeg_source",
                        "settings": {
                            "is_local_file": True,
                            "local_file": str(work / "source.mp4"),
                            "looping": True,
                            "hw_decode": False,
                        },
                        "mixers": 1,
                        "volume": 1.0,
                    },
                    {
                        "name": scene,
                        "id": "scene",
                        "settings": {
                            "id_counter": 1,
                            "items": [
                                {"name": media, "id": 1, "visible": True, "scale": {"x": 1, "y": 1}}
                            ],
                        },
                    },
                ],
            }
        )
    )
