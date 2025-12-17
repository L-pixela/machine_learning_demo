from flask import Flask, request, jsonify
from flask_cors import CORS
import joblib
import pandas as pd
import numpy as np
import os
import sys

app = Flask(__name__, static_folder='../budget-tracker', static_url_path='')
CORS(app)

ARIMA_PATH = os.path.join(os.path.dirname(__file__), '../model/arima_model.joblib')
PROPHET_PATH = os.path.join(os.path.dirname(__file__), '../model/prophet.joblib')
ISO_FOREST_PATH = os.path.join(os.path.dirname(__file__), '../model/isolation_forest_model (3).joblib')

def load_models():
    models = {}
    
    # Load ARIMA
    try:
        if os.path.exists(ARIMA_PATH):
            models['arima'] = joblib.load(ARIMA_PATH)
        else:
            print(f"ARIMA model file not found at: {ARIMA_PATH}", file=sys.stderr)
    except Exception as e:
        print(f"Error loading ARIMA model: {e}", file=sys.stderr)

    # Load Prophet
    try:
        if os.path.exists(PROPHET_PATH):
            models['prophet'] = joblib.load(PROPHET_PATH)
        else:
            print(f"Prophet model file not found at: {PROPHET_PATH}", file=sys.stderr)
    except Exception as e:
        print(f"Error loading Prophet model: {e}", file=sys.stderr)

    # Load Isolation Forest
    try:
        if os.path.exists(ISO_FOREST_PATH):
            models['iso_forest'] = joblib.load(ISO_FOREST_PATH)
        else:
            print(f"Isolation Forest model file not found at: {ISO_FOREST_PATH}", file=sys.stderr)
    except Exception as e:
        print(f"Error loading Isolation Forest model: {e}", file=sys.stderr)
        
    return models

models = load_models()

@app.route('/')
def index():
    return app.send_static_file('index.html')

@app.route('/health', methods=['GET'])
def health():
    return jsonify({
        "status": "ok", 
        "models_loaded": list(models.keys())
    })

@app.route('/detect_anomaly', methods=['POST'])
def detect_anomaly():
    try:
        data = request.get_json()
        amount = data.get('amount')
        
        if amount is None:
            return jsonify({"error": "No amount provided"}), 400
            
        model = models.get('iso_forest')
        if model is None:
            return jsonify({"error": "Anomaly detection model not loaded"}), 500

        # Reshape for prediction (single sample, single feature)
        # Check if amount is a number
        try:
            val = float(amount)
        except ValueError:
             return jsonify({"error": "Invalid amount"}), 400
             
        # Predict
        # Isolation Forest predict returns -1 for anomaly, 1 for normal
        prediction = model.predict([[val]])
        result = int(prediction[0])
        
        return jsonify({
            "result": result,
            "message": "Anomaly detected" if result == -1 else "Normal transaction"
        })

    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/predict', methods=['POST'])
def predict():
    try:
        data = request.get_json()
        model_type = data.get('model_type', 'arima').lower()
        expense_amounts = data.get('expense_amounts', [])
        
        model = models.get(model_type)
        if model is None:
            return jsonify({"error": f"Model '{model_type}' not loaded or not found"}), 500

        value = None

        if model_type == 'arima':
            # statsmodels ARIMA
            if hasattr(model, 'forecast'):
                steps = 1
                prediction = model.forecast(steps=steps)
                
                if isinstance(prediction, (pd.Series, pd.DataFrame)):
                    value = prediction.iloc[0]
                elif isinstance(prediction, (np.ndarray, list)):
                    value = prediction[0]
                else:
                    value = float(prediction)
            else:
                 return jsonify({"error": "ARIMA model does not support 'forecast'"}), 500

        elif model_type == 'prophet':
            # Prophet
            # We assume the model is trained and we want to predict the next step.
            # Prophet requires a dataframe for dates. 
            # If we don't have history, we assume make_future_dataframe picks up from end of training.
            try:
                # Default to monthly frequency if not specified, or just let it default
                # periods=1 implies 1 step into future
                future = model.make_future_dataframe(periods=1, freq='M') 
                forecast = model.predict(future)
                value = forecast.iloc[-1]['yhat']
            except Exception as e:
                return jsonify({"error": f"Prophet prediction failed: {str(e)}"}), 500
        
        else:
            return jsonify({"error": f"Unknown model type: {model_type}"}), 400

        if value is None:
            return jsonify({"error": "Prediction returned no value"}), 500

        return jsonify({
            "predicted_expense": round(float(value), 2),
            "model_used": model_type,
            "message": "Prediction successful."
        })

    except Exception as e:
        return jsonify({"error": str(e)}), 500

if __name__ == '__main__':
    app.run(debug=True, port=5000)
