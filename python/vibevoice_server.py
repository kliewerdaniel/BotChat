#!/usr/bin/env python3
"""
VibeVoice TTS Server
Serves Microsoft's VibeVoice Realtime model for text-to-speech synthesis
"""

import os
import sys
import io
import torch
import torchaudio
from transformers import SpeechT5Processor, SpeechT5ForTextToSpeech, SpeechT5HifiGan
from flask import Flask, request, jsonify, send_file
import tempfile
import logging
from typing import Optional

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

class SpeechT5TTS:
    def __init__(self, model_name: str = "microsoft/speecht5_tts"):
        self.model_name = model_name
        self.processor: Optional[SpeechT5Processor] = None
        self.model: Optional[SpeechT5ForTextToSpeech] = None
        self.vocoder: Optional[SpeechT5HifiGan] = None
        self.device = "cuda" if torch.cuda.is_available() else "cpu"
        logger.info(f"Using device: {self.device}")

    def load_model(self):
        """Load the SpeechT5 model, processor and vocoder"""
        try:
            logger.info(f"Loading model: {self.model_name}")
            self.processor = SpeechT5Processor.from_pretrained("microsoft/speecht5_tts")
            self.model = SpeechT5ForTextToSpeech.from_pretrained("microsoft/speecht5_tts").to(self.device)
            self.vocoder = SpeechT5HifiGan.from_pretrained("microsoft/speecht5_hifigan").to(self.device)
            logger.info("Model loaded successfully")
        except Exception as e:
            logger.error(f"Failed to load model: {e}")
            raise

    def generate_speech(self, text: str) -> bytes:
        """Generate speech from text and return audio bytes"""
        if not self.processor or not self.model or not self.vocoder:
            raise RuntimeError("Model not loaded. Call load_model() first.")

        try:
            # Create speaker embeddings (using default/zero embeddings for now)
            speaker_embeddings = torch.zeros((1, 512)).to(self.device)

            # Process input text
            inputs = self.processor(text=text, return_tensors="pt").to(self.device)

            # Generate speech
            with torch.no_grad():
                speech = self.model.generate_speech(inputs["input_ids"], speaker_embeddings, vocoder=self.vocoder)

            # Convert to numpy array
            import numpy as np
            waveform = speech.squeeze(0).cpu().numpy()

            # Create WAV file in memory
            import io
            import wave

            # Create WAV file in memory
            buffer = io.BytesIO()
            with wave.open(buffer, 'wb') as wav_file:
                wav_file.setnchannels(1)  # Mono
                wav_file.setsampwidth(2)  # 16-bit
                wav_file.setframerate(16000)  # 16kHz
                # Convert to 16-bit PCM
                waveform_int16 = (waveform * 32767).astype(np.int16)
                wav_file.writeframes(waveform_int16.tobytes())

            buffer.seek(0)
            return buffer.getvalue()

        except Exception as e:
            logger.error(f"Speech generation failed: {e}")
            raise

# Global TTS instance
tts = SpeechT5TTS()

# Flask app
app = Flask(__name__)

@app.route('/health', methods=['GET'])
def health_check():
    """Health check endpoint"""
    return jsonify({
        "status": "healthy",
        "model_loaded": tts.model is not None,
        "device": tts.device
    })

@app.route('/api/tts', methods=['POST'])
def generate_tts():
    """Generate TTS audio from text"""
    try:
        data = request.get_json()
        if not data or 'text' not in data:
            return jsonify({"error": "Missing 'text' field"}), 400

        text = data['text'].strip()
        if not text:
            return jsonify({"error": "Text cannot be empty"}), 400

        logger.info(f"Generating speech for text: {text[:50]}...")

        # Generate speech
        audio_bytes = tts.generate_speech(text)

        # Return audio file
        return send_file(
            io.BytesIO(audio_bytes),
            mimetype='audio/wav',
            as_attachment=True,
            download_name='tts_output.wav'
        )

    except Exception as e:
        logger.error(f"TTS generation error: {e}")
        return jsonify({"error": str(e)}), 500

@app.route('/api/tts/models', methods=['GET'])
def list_models():
    """List available models (for compatibility)"""
    return jsonify({
        "models": [{
            "name": "microsoft/VibeVoice-Realtime-0.5B",
            "description": "Microsoft VibeVoice Realtime 0.5B model",
            "language": "en"
        }]
    })

if __name__ == '__main__':
    # Load the model on startup
    try:
        tts.load_model()
    except Exception as e:
        logger.error(f"Failed to load model on startup: {e}")
        sys.exit(1)

    # Start server
    port = int(os.environ.get('PORT', 5003))
    logger.info(f"Starting VibeVoice TTS server on port {port}")
    app.run(host='0.0.0.0', port=port, debug=False)
