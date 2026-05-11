from rest_framework.views import exception_handler


def custom_exception_handler(exc, context):
    response = exception_handler(exc, context)
    if response is not None:
        if isinstance(response.data, dict):
            response.data = {
                "error": True,
                "status_code": response.status_code,
                "message": _get_error_message(response.data),
                "details": response.data,
            }
        elif isinstance(response.data, list):
            response.data = {
                "error": True,
                "status_code": response.status_code,
                "message": response.data[0] if response.data else "An error occurred",
                "details": response.data,
            }
    return response


def _get_error_message(data):
    if "detail" in data:
        return str(data["detail"])
    if "message" in data:
        return str(data["message"])
    for key, value in data.items():
        if isinstance(value, list) and value:
            return f"{key}: {value[0]}"
        if isinstance(value, str):
            return f"{key}: {value}"
    return "An error occurred"