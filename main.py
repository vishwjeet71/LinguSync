# Standard Library
import asyncio
import logging
import os
import gc
from contextlib import asynccontextmanager, suppress
from datetime import datetime
from pathlib import Path
import shutil
from typing import Literal

# Third-party Libraries
from fastapi import (
    FastAPI,
    HTTPException,
    Response,
    WebSocket,
    WebSocketDisconnect,
    status,
)
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from starlette.responses import FileResponse
from starlette.websockets import WebSocketState
from torch import device
import av

# Local Application Imports
from backend.appDataBase.ApplicationSql import (
    add_sql_data,
    app_data_path,
    fetch_record,
    load_data_from_sql,
    remove_record,
    sql_path,
    NotFoundError,
)
from backend.resourcesManagement import (
    DownloadManager,
    get_file_credentials,
    inverse_file_status,
)
from backend.modelsProcessing import TranslationPipeline
from backend.mediaPreview import create_browser_preview
from backend.systemDetail import get_system_details

logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.download_manager = DownloadManager(str(app_data_path))
    app.state.pipeline = TranslationPipeline(
        data_dir=str(app_data_path), device=device("cuda")
    )
    yield
    await app.state.download_manager.close()
    await app.state.pipeline.close()


app = FastAPI(
    title="LinguSync",
    description="Local video Translation System.",
    version="1.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Input schema
class SaveProject(BaseModel):
    project_name: str


class ProjectId(BaseModel):
    project_id: int


class ProjectUpdate(BaseModel):
    project_id: int
    input_video: str


class Resources(BaseModel):
    model_name: str
    file_name: str


class PipelineInput(BaseModel):
    project_id: int
    input_audio_path: str
    source_language: str
    target_language: str


@app.get("/lingusync")
async def get_health():
    return {"status": "ok"}


@app.get("/system/paths")
async def get_paths():
    return {"app_data_path": app_data_path, "sql_path": sql_path}


@app.get("/load_data")
async def get_data(response: Response):

    try:
        return load_data_from_sql()

    except Exception as e:
        logger.exception(e)
        response.status_code = status.HTTP_500_INTERNAL_SERVER_ERROR
        return {"CM": f"Unable to load data: {e}", "UM": "Unable to load Data!"}


@app.post("/save_project")
async def save_project(body: SaveProject, response: Response):

    now = datetime.now()

    try:
        result = add_sql_data(
            table_name="projects",
            data={
                "project_name": body.project_name,
                "created_at": now.strftime("On %Y-%m-%d at %H:%M"),
            },
        )

        if result:
            return {
                "CM": "Project created successfully.",
                "UM": "Project created successfully!",
            }

    except Exception as e:
        logger.exception(e)
        response.status_code = status.HTTP_500_INTERNAL_SERVER_ERROR
        return {
            "CM": f"Operation failed: {e}",
            "UM": "Something went wrong. Please try again later.",
        }


@app.post("/get/project")
async def get_project_by_id(body: ProjectId, response: Response):
    project_name = ""
    file_list = []
    final_output_path = None

    try:
        record = fetch_record(row_id=body.project_id)["UM"]

        if record:
            project_name = record.get("project_name", "")

            if project_name:
                project_dir = os.path.join(app_data_path, "projects", project_name)

                file_list = os.listdir(project_dir)
                final_output = False

                for n in file_list:
                    if n == "output_video.mp4":
                        final_output = True

                if final_output:
                    final_output_path = os.path.join(project_dir, "output_video.mp4")

        return {
            "CM": f"Data loaded successfully for id: {body.project_id}",
            "UM": record,
            "files_list": file_list,
            "output_file": final_output_path,
        }

    except ValueError as e:
        logger.exception(e)
        response.status_code = status.HTTP_404_NOT_FOUND
        return {
            "CM": f"No data found for id: {body.project_id}",
            "UM": "No data found.",
        }

    except Exception as e:
        logger.exception(e)
        response.status_code = status.HTTP_500_INTERNAL_SERVER_ERROR
        return {
            "CM": f"Failed to load data for id: {body.project_id}: {e}",
            "UM": "Failed to load data.",
        }


async def get_project_media_preview(
    project_id: int, media_kind: Literal["input", "output"]
) -> tuple[Path, str]:
    try:
        project = fetch_record(row_id=project_id)["UM"]
    except ValueError as error:
        raise HTTPException(status_code=404, detail="Project not found.") from error

    if media_kind == "output":
        project_name = project.get("project_name")
        source_path = (
            Path(app_data_path) / "projects" / project_name / "output_video.mp4"
            if project_name
            else None
        )
    else:
        source_path = project.get("input_video")

    if not source_path or not os.path.isfile(source_path):
        raise HTTPException(
            status_code=404,
            detail=f"Project {media_kind} media was not found.",
        )

    try:
        preview_path, media_type = await asyncio.to_thread(
            create_browser_preview, source_path
        )
    except (av.error.FFmpegError, OSError, ValueError) as error:
        logger.exception(
            "Unable to prepare %s media preview for project %s",
            media_kind,
            project_id,
        )
        raise HTTPException(
            status_code=415,
            detail=f"Unable to prepare this media for playback: {error}",
        ) from error

    return preview_path, media_type


@app.get("/project/{project_id}/media-preview/{media_kind}/prepare")
async def prepare_project_media_preview(
    project_id: int, media_kind: Literal["input", "output"]
):
    _, media_type = await get_project_media_preview(project_id, media_kind)
    return {"ready": True, "media_type": media_type}


@app.get("/project/{project_id}/media-preview/{media_kind}")
async def stream_project_media_preview(
    project_id: int, media_kind: Literal["input", "output"]
):
    preview_path, media_type = await get_project_media_preview(project_id, media_kind)
    return FileResponse(
        preview_path,
        media_type=media_type,
        headers={"Cache-Control": "no-store"},
    )


@app.post("/project/update")
async def update_project(body: ProjectUpdate, response: Response):

    try:

        result = add_sql_data(
            table_name="projects",
            update=True,
            row_id=body.project_id,
            data={
                "input_video": body.input_video,
                "stt_output": None,
                "trans_output": None,
                "tts_output": None,
                "final_output": None,
            },
        )

        if result:
            return {
                "CM": "Data updated.",
                "UM": "Data updated successfully!",
            }

    except ValueError as e:
        logger.exception(e)
        response.status_code = status.HTTP_422_UNPROCESSABLE_CONTENT
        return {
            "CM": f"Invalid or missing row ID: {body.project_id}",
            "UM": "Invalid data. Please provide a valid row ID.",
        }

    except NotFoundError as DNF:
        logger.exception(DNF)
        response.status_code = status.HTTP_404_NOT_FOUND
        return {
            "CM": f"Unable to locate row: {body.project_id}",
            "UM": "Data not found.",
        }

    except Exception as e:
        logger.exception(e)
        response.status_code = status.HTTP_500_INTERNAL_SERVER_ERROR
        return {
            "CM": f"Failed to update project: {body.project_id}",
            "UM": "Unable to update your details.",
        }


@app.post("/downloads")
async def downloadResources(body: Resources, response: Response):

    manager = app.state.download_manager
    manifest_file_path = str(app_data_path) + "/models_manifest.json"

    if not os.path.exists(manifest_file_path):
        response.status_code = status.HTTP_404_NOT_FOUND
        return {
            "CM": "Model manifest file not found.",
            "UM": "Model information file is missing.",
        }

    model_name = body.model_name
    file_url, file_name, relative_path = get_file_credentials(
        body.file_name, model_name
    )

    isRemoval = inverse_file_status(model_name, file_name)

    # File removal
    if isRemoval:
        try:
            os.remove(f"{str(app_data_path)}/{relative_path + file_name}")

            inverse_file_status(model_name, file_name, inverse=True)

            return {
                "CM": f"{file_name} was removed from the device.",
                "UM": f"{file_name} was removed!",
            }

        except Exception as e:
            response.status_code = status.HTTP_500_INTERNAL_SERVER_ERROR
            return {
                "CM": f"Failed to remove file '{file_name}'. Error: {e}",
                "UM": f"Unable to remove '{file_name}' from {model_name}.",
            }

    # Start download
    try:
        download_id = await manager.download_file(
            file_url, file_name, relative_path, model_name=model_name
        )

        return {"CM": download_id, "UM": f"{file_name} started downloading."}

    except ValueError as e:
        response.status_code = status.HTTP_400_BAD_REQUEST
        return {"CM": f"Downloading failed: {e}", "UM": "Unable to download!"}

    except Exception as e:
        response.status_code = status.HTTP_500_INTERNAL_SERVER_ERROR
        return {
            "CM": f"Failed to download '{file_name}'. Error: {e}",
            "UM": f"Unable to download '{file_name}'. Please try again.",
        }


@app.delete("/downloads/{download_id}")
async def cancel_download(download_id: str, response: Response):

    manager = app.state.download_manager

    success = await manager.cancel_download(download_id)

    if not success:
        response.status_code = status.HTTP_404_NOT_FOUND
        return {
            "CM": f"For {download_id} Download was not found or cannot be cancelled",
            "UM": "Download not found or cannot be cancelled",
        }

    return {"CM": f"process id: {download_id} cancelled", "UM": "cancelled"}


@app.get("/downloads/{download_id}")
async def download_status(download_id: str, response: Response):

    manager = app.state.download_manager
    process_status = manager.get_status(download_id)

    if not process_status:
        response.status_code = status.HTTP_400_BAD_REQUEST
        return {
            "CM": f"Download not found with id: {download_id}",
            "UM": "Download not found",
        }

    return process_status


@app.websocket("/downloads/{download_id}/progress")
async def download_progress(websocket: WebSocket, download_id: str):

    await websocket.accept()

    manager = app.state.download_manager
    disconnected = asyncio.Event()

    async def monitor_disconnect():
        try:
            while True:
                message = await websocket.receive()

                if message["type"] == "websocket.disconnect":
                    disconnected.set()
                    return

        except WebSocketDisconnect:
            disconnected.set()

    disconnect_task = asyncio.create_task(monitor_disconnect())

    try:
        while not disconnected.is_set():

            status = manager.get_status(download_id)

            if status is None:
                await websocket.send_json({"error": "Download not found"})
                break

            # Avoid modifying the download manager's original status.
            status = dict(status)

            if status.get("error") is None:
                status.pop("error", None)

            await websocket.send_json(status)

            if status["status"] in ("completed", "failed", "cancelled"):
                break

            try:
                await asyncio.wait_for(disconnected.wait(), timeout=0.5)
            except asyncio.TimeoutError:
                pass

    except WebSocketDisconnect:
        disconnected.set()

    except (OSError, RuntimeError):
        disconnected.set()
        logger.warning("WebSocket disconnected for download %s", download_id)

    except Exception:
        logger.exception("Download progress WebSocket error: %s", download_id)

    finally:
        disconnect_task.cancel()

        with suppress(asyncio.CancelledError):
            await disconnect_task

        # Close only if both sides still consider the connection open.
        if (
            not disconnected.is_set()
            and websocket.client_state == WebSocketState.CONNECTED
            and websocket.application_state == WebSocketState.CONNECTED
        ):
            await websocket.close()


@app.get("/downloads")
async def get_active_downloads():
    manager = app.state.download_manager

    return {"downloads": manager.get_active_downloads()}


@app.delete("/remove/{projectId}")
async def remove_project(projectId: int, response: Response):

    try:

        project_data = fetch_record(row_id=projectId)["UM"]

        if not isinstance(project_data, dict):
            raise NotFoundError(f"Project not found with ID: {projectId}")

        project_name = project_data.get("project_name", None)
        if not project_name:
            raise ValueError(f"Invalid Project name: {project_name}")

        project_location = os.path.join(app_data_path, "projects", project_name)
        shutil.rmtree(project_location)
        logger.info(f"{project_name} Data was removed form device.")

        opration_result = remove_record(row_id=projectId)

        if not opration_result:
            return {
                "CM": "Failed to remove project data from the database.",
                "UM": "Please try again later.",
            }

        return {
            "CM": f"Data deleted successfully for id: {projectId}",
            "UM": "Project removed successfully",
        }

    except Exception as e:
        logger.exception(e)
        response.status_code = status.HTTP_500_INTERNAL_SERVER_ERROR
        return {
            "CM": f"Failed to delete data for id: {projectId}: {str(e)}",
            "UM": "Failed to remove data.",
        }


@app.post("/translate/project")
async def run_translation_pipeline(body: PipelineInput, response: Response):

    allow_video_format = {"mkv", "mp4"}
    input_audio_path = body.input_audio_path

    try:

        project_data = fetch_record(row_id=body.project_id)["UM"]
        input_path = project_data["input_video"]
        project_name = project_data["project_name"]

        is_video = (
            True if input_path.strip().split(".")[-1] in allow_video_format else False
        )

        if is_video:
            input_audio_path = os.path.join(
                app_data_path, "projects", project_name, "extracted_audio.mp3"
            )

            container = av.open(input_path)
            audio = container.streams.audio[0]

            with av.open(input_audio_path, mode="w") as output:
                stream = output.add_stream("libmp3lame", rate=audio.rate)

                stream.bit_rate = 192000  # Approximate target for VBR quality 2

                for frame in container.decode(audio):
                    for packet in stream.encode(frame):
                        output.mux(packet)

                for packet in stream.encode():
                    output.mux(packet)

            container.close()

        translation_process = app.state.pipeline
        task_id = await translation_process.create_task(
            project_id=int(body.project_id),
            input_audio_path=input_audio_path,
            project_name=project_name,
            source_language=body.source_language,
            target_language=body.target_language,
        )

        result = add_sql_data(
            table_name="projects",
            update=True,
            row_id=body.project_id,
            data={"processing_id": task_id},
        )

        if not result:
            raise ValueError("Unable to save the task ID to the project database.")

        return {
            "CM": f"Translation task created successfully with ID: '{task_id}'",
            "UM": "Translation started successfully.",
        }

    except ValueError as e:
        translation_process.cancle_task(task_id)
        logger.exception(e)
        response.status_code = status.HTTP_500_INTERNAL_SERVER_ERROR
        return {
            "CM": "Could not save the task ID to the database.",
            "UM": "Something went wrong while saving the data.",
        }

    except Exception as e:
        logger.exception(e)
        response.status_code = status.HTTP_500_INTERNAL_SERVER_ERROR
        return {
            "CM": f"Something went wrong while creating the translation task. {str(e)}",
            "UM": "Unable to create the task at this moment.",
        }


@app.websocket("/translate/task/get/{task_id}")
async def task_details(websocket: WebSocket, task_id: str):

    await websocket.accept()

    pipeline = app.state.pipeline

    try:
        while True:
            task_data = pipeline.get_task_details(task_id)

            if task_data is None:
                await websocket.send_json(
                    {
                        "status": "not_found",
                        "error": "Task not found",
                    }
                )
                break

            await websocket.send_json(task_data)

            if task_data.get("status") in (
                "Completed",
                "failed",
                "cancelled",
            ):
                break

            await asyncio.sleep(0.5)

    except WebSocketDisconnect:
        pass

    except RuntimeError as e:
        logger.debug(f"WebSocket closed: {e}")

    finally:
        if websocket.application_state == WebSocketState.CONNECTED:
            try:
                await websocket.close()
            except RuntimeError:
                pass


@app.post("/translate/task/cancel/{task_id}")
async def cancel_task(task_id: str, response: Response):
    translation_process = app.state.pipeline

    result = await translation_process.cancel_task(task_id)

    if result:
        return {
            "CM": f"Translation task '{task_id}' cancelled successfully.",
            "UM": "Translation cancelled successfully.",
        }

    response.status_code = status.HTTP_500_INTERNAL_SERVER_ERROR
    return {
        "CM": f"Unable to cancel task '{task_id}'. Task not found or already finished.",
        "UM": "Unable to cancel translation.",
    }


@app.post("project/{project_id/export/file}")
async def export_file(project_id: int, response: Response):
    ...


@app.get("/about/system")
async def about_system():
    details = await asyncio.to_thread(get_system_details)
    return {
        "CM": "System details loaded successfully.",
        "UM": details,
    }